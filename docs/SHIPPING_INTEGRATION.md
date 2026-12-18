# ROVAN — Shipping and delivery design

Status: **Phase 1 draft for review.** Carrier **not selected** (decision D-4). Two operating modes
run side by side: **manual** and **API-integrated**, chosen per order.

## 1. Configuration managed by admins (both modes)
- **Zones**: by emirate, optionally narrowed to cities/areas (e.g. Dubai, Abu Dhabi city, Al Ain,
  Northern Emirates, remote areas).
- **Delivery methods**: standard, express, same day, … (name per language, active flag).
- **Rates** per zone × method: price, free-shipping threshold, minimum order, ETA range and text,
  COD allowed, COD fee, special fees (e.g. remote area).
- **Shipping providers**: list of carriers the business uses, each either `manual` (just a name and a
  tracking URL template) or `api` (an adapter is installed and enabled with credentials in env vars).
- **Default fulfilment mode** and default provider; can be changed per order.

Checkout only asks the **shipping module** for "available methods and fees for this address and
cart" — it has no carrier logic. In API mode with live rating, the module may call the carrier for
rates (cached briefly) and fall back to the configured table if the carrier is unavailable.

## 2. Manual mode (Method A)
Admin, on an order:
1. Selects provider (any configured), creates a shipment (all or some items).
2. Enters tracking number (tracking URL generated from the provider's template), ETA, notes.
3. Updates status: `pending → picked_up → in_transit → out_for_delivery → delivered` or
   `failed` (reason, reschedule date) / `returned` / `cancelled`.
4. Each change appends a `tracking_events` row (`source = manual`) and can notify the customer.
5. Failed delivery: exception queue in the dashboard; options re-attempt, contact customer, return.

## 3. API mode (Method B)

```ts
export interface ShippingCarrier {
  readonly code: string
  readonly capabilities: {
    rates: boolean; availability: boolean; createShipment: boolean; label: boolean
    tracking: boolean; webhooks: boolean; cancel: boolean; returns: boolean; cod: boolean
    pickupRequest: boolean
  }
  getRates?(input: RateRequest): Promise<RateQuote[]>
  checkAvailability?(address: Address): Promise<{ deliverable: boolean; reason?: string }>
  createShipment?(input: ShipmentRequest & { idempotencyKey: string }): Promise<{ providerShipmentId: string; trackingNumber: string; labelPdf?: Buffer; eta?: string }>
  getLabel?(providerShipmentId: string): Promise<Buffer>
  track?(trackingNumber: string): Promise<TrackingEvent[]>
  parseWebhook?(rawBody: Buffer, headers: Headers): Promise<{ eventId: string; trackingNumber: string; events: TrackingEvent[] }>
  cancelShipment?(providerShipmentId: string): Promise<void>
  createReturn?(input: ReturnRequest): Promise<{ providerShipmentId: string; trackingNumber: string; labelPdf?: Buffer }>
}
```

- The admin UI shows only actions the adapter supports (`capabilities`); anything unsupported falls
  back to manual steps for that order. **No carrier is assumed to support every operation.**
- Calls run in background jobs with timeouts (10 s), retries with backoff, and a circuit breaker; a
  failed API call never blocks checkout and leaves the shipment in `pending` with an admin alert.
- Labels are stored privately (signed URLs).
- Tracking: webhook when offered (signature/secret verified, deduped by event id) plus a polling job
  for active shipments every 2–4 hours as a safety net.
- Carrier status codes are mapped to our statuses in the adapter; the raw code is kept on the event.
- COD amounts are sent from the order total; reconciliation of COD remittances against delivered COD
  orders is a report.

## 4. Order ↔ shipment rules
- An order can have several shipments (split shipping); each shipment lists items and quantities.
- Order fulfilment status is derived: all items delivered → `delivered`; any shipped → `shipped` /
  `partially_shipped`.
- Shipping fees charged are stored on the order (snapshot); later rate changes do not affect it.

## 5. Customer-facing
Delivery fee and ETA shown in cart (estimate) and checkout (final). Tracking page and emails show
status in the customer's language with the carrier tracking link when available.

## 6. Testing
Unit tests for zone/rate selection and free-shipping thresholds; integration tests with a **fake
carrier** (supports/does not support each capability, timeouts, failures, duplicate webhooks); E2E for
manual fulfilment; sandbox tests against the chosen carrier.
