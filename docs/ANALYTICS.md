# ROVAN — Analytics and tracking architecture

Status: **Phase 1 draft for review.**

## 1. Two layers
1. **First-party business analytics** (our database) — powers the admin dashboard. Sales metrics come
   from orders/payments/refunds (exact). Visitor metrics come from first-party events (accurate for
   consented visitors; see section 4).
2. **Marketing tags** (GTM → GA4, Meta Pixel, Google Ads, TikTok Pixel) — for ad optimization and
   attribution. Loaded **only after consent**. IDs configured in the admin; no code change needed.

```mermaid
flowchart LR
  UI[Storefront components] -->|track(name, payload)| DL[Event layer]
  DL -->|consent: analytics| FP[POST /api/store/events → analytics_events]
  DL -->|consent: marketing| GTM[dataLayer → GTM → GA4 / Meta / TikTok / Ads]
  SRV[Server: order paid] -->|purchase, authoritative| FP
  SRV -.optional, consent-based.-> CAPI[Meta CAPI / GA4 Measurement Protocol]
  FP --> AGG[Nightly job → analytics_daily]
  AGG --> DASH[Admin analytics]
  ORD[(orders, payments, refunds)] --> DASH
```

## 2. Event catalogue (GA4 e-commerce naming)
| Event | Fired | Key parameters |
|---|---|---|
| page_view | every route change | path, locale, referrer, utm_* |
| view_item_list | listing/search results seen | list_id, items[] |
| view_item | product page | item_id (SKU), item_name, price, currency |
| search | search submitted | search_term, results_count |
| add_to_cart / remove_from_cart | cart change confirmed by server | items[], value |
| view_cart | cart opened | value |
| begin_checkout | checkout page | value, items[], coupon |
| add_shipping_info | delivery step done | shipping_tier |
| add_payment_info | payment method chosen | payment_type |
| purchase | **server-side**, when order becomes paid (or COD confirmed) | transaction_id (order number), value, tax, shipping, coupon, items[] |
| refund | server-side | transaction_id, value |
| sign_up / login / newsletter_signup | — | method |

Every event carries `session_id`, `locale`, `device_type`; no names, emails, phones or addresses.
For ad platforms that accept hashed identifiers (enhanced conversions), hashing is done server-side
and only with marketing consent — **optional, decision for the client**.

## 3. Dashboard metrics and their sources
| Metric | Source | Exact? |
|---|---|---|
| Gross sales, discounts, refunds, VAT, shipping, net revenue | orders/payments/refunds | exact |
| Orders by status, AOV, top products/categories, payment methods | orders | exact |
| Customers (new/returning) | orders + customers | exact |
| Visitors, sessions, page views, top pages/products, sources, campaigns, devices, country | first-party events | consented visitors only — labelled as such |
| Funnel: view → add to cart → checkout → purchase; conversion rate | events + orders | rate uses consented sessions; shown with sample size |
| Metrics without data (e.g. before tracking started, no consent) | — | shown as "not available", never estimated silently |

## 4. Privacy and consent
- Consent banner (EN/AR) with categories: necessary, analytics, marketing. Default: only necessary.
- Without analytics consent we still count **aggregate, cookieless** page views server-side (path,
  locale, referrer host, device class) — no identifiers — so traffic totals are not empty. Whether
  this is acceptable under the applicable law is a point for legal confirmation.
- Google Consent Mode v2 wired to the banner.
- No fingerprinting; IPs never stored in events (country resolved at the edge, IP dropped).

## 5. Data growth strategy
Monthly partitions of `analytics_events`; partitions older than 13 months dropped after their daily
aggregates are verified. Expected volume is small at launch (tens of thousands of events/day max);
revisit if > 5 million events/month (move ingestion to a queue or a columnar store).
