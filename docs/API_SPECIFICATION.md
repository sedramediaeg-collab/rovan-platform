# ROVAN — API architecture and endpoint specification

Status: **v1.0, frozen in Phase 2 (2026-12-18).** Request/response shapes are code: `src/modules/*/schemas.ts`.

## 1. Principles
- **Two API surfaces.** (1) The **Storefront API** — custom route handlers under `/api/store/*`,
  designed for the shopper, returning only public or owned data. (2) The **Admin API** — Payload's
  REST/GraphQL under `/api/<collection>` plus custom `/api/admin/*` actions, available only to signed-in
  admin users with the right permission. Storefront pages read catalog data server-side through
  Payload's Local API (no HTTP hop).
- JSON over HTTPS. Request bodies validated with **Zod** schemas (unknown keys rejected → no mass
  assignment). Max body 100 KB (uploads separately limited).
- Locale via path (`/en`, `/ar`) for pages and `Accept-Language` / `?locale=` for API responses.
- Money in responses: `{ "amount": 12500, "currency": "AED", "formatted": "AED 125.00" }` (fils).
- Errors: `{ "error": { "code": "OUT_OF_STOCK", "message": "<localized>", "field": "items[0]", "requestId": "…" } }`.
  No stack traces, SQL or internal paths. HTTP codes: 400 validation, 401 unauthenticated, 403
  forbidden, 404 not found (also for resources the caller doesn't own — no existence leaks), 409
  conflict/idempotency mismatch, 422 business rule, 429 rate limited, 5xx generic.
- Every response carries `X-Request-Id` (correlation id, also in logs and audit entries).
- State-changing storefront requests: same-origin cookies with `SameSite=Lax`, CSRF token
  (double-submit) on cookie-authenticated POST/PATCH/DELETE, `Origin` check.
- Rate limits per IP and per account/cart (table in SECURITY.md).
- Versioning: storefront API is internal to the app; breaking changes ship with the frontend in the
  same release. If an external consumer appears (mobile app), introduce `/api/v1`.

## 2. Storefront API (`/api/store`)

Auth: **public** = no auth; **cart** = cart cookie (`rovan_cart`, HTTP-only, random 128-bit token);
**customer** = customer session cookie; ownership enforced server-side.

### Catalog
| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/products` | public | List published products. Query: `type`, `concern`, `line`, `brand`, `minPrice`, `maxPrice`, `sort` (`featured`/`price_asc`/`price_desc`/`newest`/`best_selling`), `page`, `limit≤48`. |
| GET | `/products/{slug}` | public | Product detail incl. variants (price, availability `in_stock`/`low`/`out`), pairings, approved mixes. |
| GET | `/search?q=` | public | Full-text + trigram search; `q` 2–80 chars; returns products and routines. |
| GET | `/routines`, `/routines/{slug}` | public | Routines with step products. |
| GET | `/brands`, `/brands/{slug}` | public | Brands (incl. coming soon). |

### Cart
| Method | Path | Auth | Body / notes |
|---|---|---|---|
| GET | `/cart` | cart | Returns items, server-calculated totals, warnings (price changed, stock reduced). Creates no cart. |
| POST | `/cart/items` | cart (creates if missing) | `{ variantId, qty }` — validates active, published, qty ≤ available and ≤ cap. |
| PATCH | `/cart/items/{variantId}` | cart | `{ qty }` (0 removes). |
| DELETE | `/cart/items/{variantId}` | cart | — |
| POST | `/cart/promo` | cart | `{ code }` → applied or localized reason (expired, minimum not met, not applicable). Rate-limited. |
| DELETE | `/cart/promo` | cart | — |
| POST | `/cart/shipping-estimate` | cart | `{ emirate, city?, area? }` → available methods with fee + ETA. |

### Checkout
| Method | Path | Auth | Body / notes |
|---|---|---|---|
| POST | `/checkout` | cart (+customer optional) | Header `Idempotency-Key` (uuid). Body: `{ email, locale, address{fullName, phone, emirate, city, area, street, building, apartment?, landmark?, instructions?}, deliveryMethod, paymentMethod, marketingOptIn, acceptTerms, expectedTotal }`. `expectedTotal` is the total the shopper saw; if the server's total differs the request fails with `PRICE_CHANGED` and nothing is charged. Server: re-price, validate, reserve stock, create order `pending_payment`, create payment via provider adapter. Returns `{ orderNumber, confirmationToken, payment: { type: 'redirect' \| 'embedded' \| 'none', url?, clientToken? } }`. |
| GET | `/checkout/status/{confirmationToken}` | token | Polled by the confirmation page: `{ status, paymentStatus }`. Token is random, single-order, expires in 30 days. |
| POST | `/checkout/{confirmationToken}/retry-payment` | token | New payment attempt for a `pending_payment` order (same reservation if not expired). |

### Payments and shipping webhooks
| Method | Path | Auth | Notes |
|---|---|---|---|
| POST | `/api/webhooks/payments/{provider}` | provider signature | Raw body; signature verified by the adapter; event stored (dedupe); 200 returned quickly; processing in a job. |
| POST | `/api/webhooks/shipping/{carrier}` | carrier signature / shared secret + IP allow-list where offered | Same pattern; tracking events appended. |

### Customer account
| Method | Path | Auth | Notes |
|---|---|---|---|
| POST | `/account/register` | public | `{ email, password, firstName, lastName, phone?, locale, marketingOptIn }` → sends verification email. Same response whether email exists or not (no enumeration). |
| POST | `/account/verify-email` | public | `{ token }` |
| POST | `/account/login` | public | Rate-limited; lockout after repeated failures; generic error. |
| POST | `/account/logout` | customer | Invalidates the session server-side. |
| POST | `/account/forgot-password` | public | Always 200; single-use token, 1-hour expiry. |
| POST | `/account/reset-password` | public | `{ token, password }`; invalidates other sessions. |
| GET/PATCH | `/account/me` | customer | Profile; email change requires re-verification. |
| GET/POST/PATCH/DELETE | `/account/addresses(/{id})` | customer | Ownership checked on every id. |
| GET | `/account/orders`, `/account/orders/{number}` | customer | Only own orders. |
| GET/POST/DELETE | `/account/wishlist(/{productId})` | customer | — |
| POST | `/account/export` | customer | Queues a data export email. |
| POST | `/account/delete` | customer | Re-auth required; anonymizes per retention policy. |
| POST | `/orders/track` | public | `{ orderNumber, emailOrPhone }` → status + tracking. Rate-limited; generic not-found. |

### Engagement
| Method | Path | Auth | Notes |
|---|---|---|---|
| POST | `/newsletter` | public | `{ email, locale, consent: true }`; double opt-in email. |
| POST | `/contact` | public | `{ name, email, phone?, message }`; honeypot + rate limit; stored and emailed. |
| POST | `/reviews` | customer | Only for delivered orders containing the product; moderated. |
| POST | `/events` | public (consent) | Batched analytics events `{ events: [{ name, ts, path, productId?, … }] }`; max 20 per batch; schema per event name. |

## 3. Admin API

Payload's generated REST endpoints (`/api/products`, `/api/orders`, …) are used by the admin UI.
Every collection has `read/create/update/delete` access functions mapped to permissions (SECURITY.md
section 4). Business actions that must not be raw field edits are **custom endpoints**, and the
corresponding fields are read-only in the admin:

| Method | Path | Permission | Action |
|---|---|---|---|
| POST | `/api/admin/orders/{id}/transition` | `orders.update_status` | `{ to, note }` — validated against the state machine. |
| POST | `/api/admin/orders/{id}/cancel` | `orders.cancel` | Releases stock; refunds if paid (requires `payments.refund`). |
| POST | `/api/admin/orders/{id}/refunds` | `payments.refund` | `{ amount, reason, items? }` + `Idempotency-Key`. |
| POST | `/api/admin/orders/{id}/notes` | `orders.note` | Internal note. |
| GET | `/api/admin/orders/{id}/invoice.pdf` | `orders.read` | Signed, short-lived URL. |
| POST | `/api/admin/orders/{id}/shipments` | `shipping.manage` | `{ mode: 'manual' \| 'carrier', providerId, items, trackingNumber?, eta? }` |
| POST | `/api/admin/shipments/{id}/label` | `shipping.manage` | Carrier adapter label (if supported). |
| POST | `/api/admin/shipments/{id}/status` | `shipping.manage` | Manual status + note. |
| POST | `/api/admin/shipments/{id}/cancel` | `shipping.manage` | Carrier cancel if supported. |
| POST | `/api/admin/inventory/adjust` | `inventory.adjust` | `{ variantId, delta, reason, note }` → movement + level, transactional. |
| GET | `/api/admin/reports/{report}.csv\|.xlsx` | `reports.export` | Orders, items, customers, inventory, VAT; date range; streamed. |
| GET | `/api/admin/analytics/summary` | `analytics.read` | KPIs for a date range; unavailable metrics returned as `null` with reason. |
| POST | `/api/admin/auth/mfa/setup`, `/verify`, `/disable` | self | TOTP enrolment. |

## 4. Contracts as code
Zod schemas in `src/modules/*/schemas.ts` are the single source for validation and TypeScript types,
and generate an OpenAPI document (`/api/store/openapi.json`, admin-only in production) used by tests.

Frozen in Phase 2 (unit tests in `tests/unit/contracts.test.ts`):
| Module | Schemas |
|---|---|
| `common` | `Locale` (`en`/`ar`), `Fils`, `Money`, `Email` (trimmed, lower-cased), `Phone` (any country's mobile, E.164; numbers without a country code are read as UAE +971; accepts 00 prefix, spaces and Arabic-Indic digits), `Emirate` (7 emirates), `Text`, `IdempotencyKey`, `Pagination`, error codes with their HTTP status |
| `catalog` | `ListProductsQuery`, `SearchQuery` |
| `cart` | `AddCartItem`, `UpdateCartItem` (qty 0–20), `ApplyPromo`, `ShippingEstimate`, `CartToken` |
| `checkout` | `Address`, `CheckoutRequest`, `CheckoutResponse` (https-only redirects), `ConfirmationToken`, `OrderNumber` |
| `account` | `Register`, `Login`, `VerifyEmail`, `ForgotPassword`, `ResetPassword`, `UpdateProfile` (no email/role changes), `DeleteAccount`, `TrackOrder` |
| `engagement` | `NewsletterSignup`, `ContactMessage` (honeypot), `CreateReview`, `AnalyticsBatch` (ANALYTICS.md catalogue; `purchase` only server-side) |
| `orders` | `TransitionOrder`, `CancelOrder`, `CreateRefund`, `CreateOrderNote` + state machines |
| `inventory` | `AdjustInventory` (receipt must add, damage must remove, note required for corrections) |
| `shipping` | `CreateShipment` (manual or carrier), `UpdateShipmentStatus` |
| `payments` | `ProviderCode`, `NormalizedPaymentEvent` (what every adapter produces) |

Shopper prices are never accepted from the client: cart and checkout schemas have no price fields,
and strict objects reject any extra key.
