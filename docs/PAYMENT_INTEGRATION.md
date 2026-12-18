# ROVAN — Payment integration design

Status: **Phase 1 draft for review.** Provider **Stripe**, decided 2026-12-18 (D-2); integrated last, in Phase 7. Nothing here assumes
a specific provider; each adapter will be written from that provider's official documentation and SDK.

## 1. Goals
Secure, provider-independent payments: initialize on the server, pay on the provider's hosted or
tokenized UI, confirm only through the provider's verified server-side signal, handle delays,
failures, duplicates and refunds, and reconcile every order with its payment records.

## 2. Provider-agnostic interface

```ts
export type Money = { amount: number /* fils, integer */; currency: 'AED' }

export interface PaymentProvider {
  readonly code: string                     // 'telr' | 'checkout_com' | 'aps' | 'stripe' | 'cod' | ...
  readonly capabilities: {
    hostedPage: boolean
    embeddedFields: boolean
    refunds: boolean
    partialRefunds: boolean
    webhooks: boolean
    manualCapture: boolean
    methods: Array<'card' | 'apple_pay' | 'google_pay' | 'bnpl' | 'cod'>
  }

  /** Create a payment session for an order. Amount comes from the DB, never from the browser. */
  createPayment(input: {
    paymentId: string                       // our id, sent as the provider reference
    orderNumber: string
    amount: Money
    customer: { email: string; phone?: string; name?: string }
    locale: 'en' | 'ar'
    returnUrl: string
    cancelUrl: string
    idempotencyKey: string
  }): Promise<{ providerPaymentId: string; next: { type: 'redirect'; url: string } | { type: 'embedded'; clientToken: string } | { type: 'none' } }>

  /** Authoritative status from the provider API (used after webhooks, on return, and by reconciliation). */
  retrievePayment(providerPaymentId: string): Promise<{
    status: 'pending' | 'authorized' | 'captured' | 'failed' | 'cancelled' | 'expired'
    amount: Money
    method?: string
    failureCode?: string
    raw: unknown                            // stored after removing any sensitive fields
  }>

  /** Verify signature and parse; throws on invalid signature. Must use the raw request body. */
  parseWebhook(rawBody: Buffer, headers: Headers): Promise<{ eventId: string; type: string; providerPaymentId?: string; providerRefundId?: string }>

  refund?(input: { providerPaymentId: string; amount: Money; reason: string; idempotencyKey: string }): Promise<{ providerRefundId: string; status: 'pending' | 'succeeded' | 'failed' }>
  capture?(providerPaymentId: string, amount: Money): Promise<void>
  cancel?(providerPaymentId: string): Promise<void>
}
```

Adapters live in `src/modules/payments/providers/<code>/` and are registered by configuration. The
checkout and orders modules only use this interface. **Cash on delivery** is an adapter with
`next: { type: 'none' }` and no webhooks (D-3).

Credentials are read from environment variables named in config (e.g. `PAYMENT_TELR_STORE_ID`,
`PAYMENT_TELR_AUTH_KEY`), separate per environment; the admin can choose which configured provider is
active and the display order of methods, but never sees or edits secrets.

## 3. Flows

### 3.1 Successful payment
1. `POST /api/store/checkout` (idempotent) creates the order (`pending_payment`), reserves stock and
   creates a `payments` row (`created`).
2. Server calls `createPayment` with the amount from the order row → stores `providerPaymentId`,
   status `pending`.
3. Shopper pays on the provider page; is redirected to `/checkout/confirmation/{token}`. The page
   shows "confirming your payment" and polls status. **The redirect itself changes nothing.**
4. Provider sends a webhook → signature verified → `payment_events` row inserted (unique event id) →
   200 returned → job runs.
5. Job calls `retrievePayment` (authoritative), checks amount and currency equal the order total,
   then in one transaction: payment `captured`, order `paid`, reservation committed to `sale`
   movement, history rows, promotion redemption finalized. Confirmation email queued.

### 3.2 Delayed confirmation
If no webhook arrives, the confirmation page call and a reconciliation job (every 5 minutes for
payments `pending` > 2 minutes) call `retrievePayment`. Same transaction as above. Reservation TTL is
extended while a payment is `pending` at the provider, up to a maximum (e.g. 2 hours).

### 3.3 Failure, cancellation, expiry
Payment `failed`/`cancelled`/`expired` → order stays `pending_payment` and the shopper can retry
(new payment row, same order) until the reservation expires; then order `cancelled`, stock released,
email sent only if the shopper had paid nothing.

### 3.4 Amount mismatch or late success
If the provider reports `captured` for an order already cancelled (late success), the order is
flagged `needs_attention`, stock is re-reserved if available, and admins are alerted; an automatic
refund is offered, never silently performed.

### 3.5 Refunds
Admin requests a refund (full/partial, `payments.refund` permission, idempotency key) → `refunds`
row `requested` → adapter `refund` → `pending`/`succeeded` → webhook or polling finalizes → order
`partially_refunded`/`refunded`, optional restock movement. Constraint: total refunded ≤ captured.
COD refunds are recorded as manual refunds with a note (bank transfer reference).

## 4. Idempotency and duplicates
- Checkout and refund requests carry an `Idempotency-Key`; replays return the first response.
- Provider calls pass our idempotency key where the provider supports it.
- Webhooks are deduplicated by `(provider, provider_event_id)`; processing is a state transition
  that is a no-op if already applied.
- One order can have several payment attempts, but at most one `captured` payment unless an
  admin records an adjustment.

## 5. Reconciliation
Daily job compares, for the previous day, orders `paid` ↔ payments `captured` ↔ provider settlement
report (when the provider offers an API or CSV). Differences create an admin alert and a report
row. Any paid order without a captured payment (or vice versa) is impossible by DB constraint; the job
covers provider-side discrepancies.

## 6. Security and PCI DSS
- Only hosted payment pages or provider-hosted fields/tokenization: card data never touches ROVAN
  servers or logs → eligibility for **PCI DSS SAQ A** (provider to confirm per integration type).
- ROVAN responsibilities under SAQ A: serve pages over TLS, protect the scripts on the payment page
  (CSP with provider domains only; Subresource Integrity where supported), keep access to the admin
  and servers controlled, keep a vulnerability management process, and complete the provider's
  annual SAQ.
- Never store PAN, CVV, or full track data. Payment event payloads are filtered before storage.
- Webhook endpoints: signature verification with constant-time comparison; reject old timestamps
  where the provider signs them (replay protection); IP allow-list if the provider publishes ranges.
- Secrets per environment; sandbox credentials only in development and staging.

## 7. Provider evaluation checklist (for D-2)
UAE merchant eligibility for the client's entity · fees (domestic/international cards) · settlement
time and currency · hosted page quality in Arabic and English · Apple Pay / Google Pay · BNPL
(Tabby/Tamara) support · refunds and partial refunds via API · webhook signing · sandbox quality ·
official Node.js SDK or documented REST API · 3-D Secure handling · dispute process · contract terms.

## 8. Testing
Unit tests for state transitions; integration tests with a **fake provider adapter** (deterministic
success/failure/delay/duplicate webhooks); provider sandbox tests in staging for the chosen provider;
E2E for pay, fail, retry, abandon; concurrency test for duplicate webhooks and double-submit.
