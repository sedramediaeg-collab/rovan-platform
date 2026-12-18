# ROVAN — Database design

Status: **Phase 1 draft for review.** PostgreSQL 16.

## 1. Conventions
- Tables and columns `snake_case`; tables plural. Primary keys `id` (`integer` identity for Payload
  collections; `bigint` for high-volume tables such as analytics events).
- Payload stores localized fields in `<table>_locales` (one row per locale), arrays in child tables,
  and relationships in `<table>_rels` with real foreign keys. Business-critical columns that need
  constraints are kept as **plain, non-localized columns** on the main table.
- Money: **integer fils** (`bigint`, 100 = 1 AED) plus a `currency` `char(3)` column on financial
  tables. Never `float`/`real`. Every money column has `CHECK (col >= 0)` (refunds and adjustments
  are positive amounts with a direction column). Percentages as basis points (`integer`, 1500 = 15%).
- Time: `timestamptz` (UTC) for every timestamp; display in Asia/Dubai.
- Soft delete: catalog and content are **archived** (`status = 'archived'`); orders, payments,
  refunds, movements and audit entries are **never deleted**.
- Every write that touches money or stock runs in a transaction; isolation `READ COMMITTED` with
  explicit row locks or conditional updates (section 5).
- All structural changes are migrations in `src/migrations` (section 7).

## 2. Entity relationship diagram

```mermaid
erDiagram
  BRANDS ||--o{ PRODUCT_LINES : has
  BRANDS ||--o{ PRODUCTS : sells
  PRODUCT_LINES ||--o{ PRODUCTS : groups
  PRODUCTS ||--o{ VARIANTS : "sold as"
  PRODUCTS }o--o{ CATEGORIES : "type / concern"
  PRODUCTS }o--o{ INGREDIENTS : features
  PRODUCTS }o--o{ PRODUCTS : "pairs / mixes with"
  PRODUCTS }o--o{ MEDIA : images
  ROUTINES ||--o{ ROUTINE_STEPS : has
  ROUTINE_STEPS }o--o{ PRODUCTS : uses
  BUNDLES ||--o{ BUNDLE_ITEMS : contains
  BUNDLE_ITEMS }o--|| VARIANTS : of
  VARIANTS ||--|| INVENTORY_LEVELS : stock
  VARIANTS ||--o{ INVENTORY_MOVEMENTS : ledger
  VARIANTS ||--o{ STOCK_RESERVATIONS : held

  CUSTOMERS ||--o{ ADDRESSES : owns
  CUSTOMERS ||--o{ CARTS : owns
  CUSTOMERS ||--o{ WISHLIST_ITEMS : saves
  CUSTOMERS ||--o{ CONSENTS : records
  CARTS ||--o{ CART_ITEMS : contains
  CART_ITEMS }o--|| VARIANTS : of

  CUSTOMERS ||--o{ ORDERS : places
  ORDERS ||--o{ ORDER_ITEMS : contains
  ORDER_ITEMS }o--|| VARIANTS : "snapshot of"
  ORDERS ||--o{ ORDER_STATUS_HISTORY : logs
  ORDERS ||--o{ ORDER_NOTES : has
  ORDERS ||--o{ PAYMENTS : "paid by"
  PAYMENTS ||--o{ PAYMENT_EVENTS : receives
  PAYMENTS ||--o{ REFUNDS : refunded
  ORDERS ||--o{ SHIPMENTS : "fulfilled by"
  SHIPMENTS ||--o{ SHIPMENT_ITEMS : contains
  SHIPMENTS ||--o{ TRACKING_EVENTS : tracks
  SHIPPING_PROVIDERS ||--o{ SHIPMENTS : carries
  SHIPPING_ZONES ||--o{ SHIPPING_RATES : prices
  DELIVERY_METHODS ||--o{ SHIPPING_RATES : for
  ORDERS ||--o| INVOICES : billed
  PROMOTIONS ||--o{ PROMOTION_REDEMPTIONS : used
  ORDERS ||--o{ PROMOTION_REDEMPTIONS : applies
  PRODUCTS ||--o{ REVIEWS : receives
  CUSTOMERS ||--o{ REVIEWS : writes
  ORDERS ||--o{ NOTIFICATIONS : triggers

  ADMIN_USERS }o--o{ ROLES : has
  ROLES ||--o{ ROLE_PERMISSIONS : grants
  ADMIN_USERS ||--o{ AUDIT_LOGS : performs
  ANALYTICS_SESSIONS ||--o{ ANALYTICS_EVENTS : contains
```

CMS tables (pages, homepage sections, banners, FAQs, stockists, redirects, site settings, tax
settings, marketing tags) are standalone and reference `media`.

## 3. Tables

Legend: **PK** primary key, **FK** foreign key (on delete), **UQ** unique, **IX** index, **NN** not null,
**L** localized (en/ar) in `_locales`.

### 3.1 Catalog
| Table | Key columns | Constraints and indexes |
|---|---|---|
| `brands` | name, slug, status (`published`/`coming_soon`/`hidden`), sort_order, logo_id, hero_image_id; L: origin, intro, seo | UQ slug; IX status |
| `product_lines` | brand_id, name, slug | FK brand (RESTRICT); UQ slug |
| `categories` | kind (`product_type`/`concern`), parent_id, slug, sort_order; L: name | UQ (kind, slug); FK parent (SET NULL) |
| `ingredients` | name, slug, is_trademark; L: description | UQ slug |
| `products` | brand_id, line_id, slug, status (`draft`/`published`/`archived`), featured, best_seller, new_arrival, sort_order, color_accent/deep/tint, main_image_id, card_image_id, published_at; L: pack_name, tagline, short_description, for_who, benefits_title, how_to_use_*, seo_* | FK brand, line (RESTRICT); UQ slug; IX (status, sort_order); partial IX on featured/best_seller where status='published'; trigram IX on pack_name (per locale table) |
| `products_*` child tables | facts, key_ingredients, benefits, how_to_use_steps (ordered, L) | FK parent CASCADE |
| `products_rels` | pairs_with, mixes_with, categories, ingredients, gallery | FK both sides; CHECK no self-reference (trigger) |
| `variants` | product_id, size, sku, barcode, price_fils, compare_at_fils, weight_g, is_default, active, sort_order | FK product (RESTRICT); UQ sku (where not null); CHECK price_fils ≥ 0; CHECK compare_at_fils > price_fils or null; CHECK active ⇒ sku and price not null; partial UQ (product_id) where is_default |
| `routines`, `routine_steps` | step_type, note (L), products via rels | FK CASCADE from routine |
| `bundles`, `bundle_items` | price_fils, status; variant_id, qty | CHECK qty > 0 |
| `media` | filename (random), mime, filesize, width, height, focal point, sizes; L: alt | UQ filename |

### 3.2 Inventory
| Table | Key columns | Constraints and indexes |
|---|---|---|
| `inventory_levels` | variant_id, on_hand, reserved, low_stock_threshold, updated_at | PK = variant_id (FK CASCADE→RESTRICT); CHECK on_hand ≥ 0, reserved ≥ 0, reserved ≤ on_hand |
| `stock_reservations` | variant_id, order_id, qty, status (`active`/`committed`/`released`), expires_at | FK variant, order; CHECK qty > 0; IX (status, expires_at) |
| `inventory_movements` | variant_id, delta, reason (`receipt`/`sale`/`return`/`adjustment`/`damage`/`correction`), order_id, admin_user_id, note, created_at | append-only (no UPDATE/DELETE grants); IX (variant_id, created_at) |

`available = on_hand − reserved` (computed, never stored separately).

### 3.3 Customers
| Table | Key columns | Constraints and indexes |
|---|---|---|
| `customers` (auth) | email, email_verified_at, first_name, last_name, phone_e164, locale, marketing_opt_in, created_at, last_order_at, deleted_at | UQ lower(email); IX phone_e164 |
| `addresses` | customer_id, label, full_name, phone_e164, emirate, city, area, street, building, apartment, landmark, instructions, is_default | FK customer CASCADE; partial UQ (customer_id) where is_default |
| `wishlist_items` | customer_id, product_id, created_at | UQ (customer_id, product_id) |
| `consents` | customer_id or email, type (`marketing_email`/`analytics_cookies`/…), granted, source, ip_truncated, created_at | append-only |
| `newsletter_subscribers` | email, locale, status, source, consent_id | UQ lower(email) |

Customer aggregates (total spend, order count) are **computed from orders** (materialized view
refreshed by a job), not stored on the customer row, to avoid drift.

### 3.4 Cart
| Table | Key columns | Constraints and indexes |
|---|---|---|
| `carts` | token (random, 128-bit), customer_id, locale, promotion_code, status (`active`/`converted`/`abandoned`/`merged`), last_activity_at | UQ token; IX (customer_id, status); IX last_activity_at |
| `cart_items` | cart_id, variant_id, qty, added_at | FK CASCADE; UQ (cart_id, variant_id); CHECK 1 ≤ qty ≤ 20 (configurable cap) |

Carts store **no prices**; prices are always recalculated.

### 3.5 Orders
| Table | Key columns | Constraints and indexes |
|---|---|---|
| `orders` | number (UQ, from sequence `RVN-100001`), customer_id (nullable), email, phone_e164, locale, currency, subtotal_fils, discount_fils, shipping_fils, tax_fils, total_fils, tax_rate_bp, prices_include_tax, status, payment_status, fulfilment_status, shipping_address (JSONB snapshot), billing_address (JSONB), delivery_method_code, fulfilment_mode (`manual`/`carrier`), utm (JSONB), checkout_idempotency_key, placed_at, cancelled_at | UQ number; UQ checkout_idempotency_key; CHECK total_fils = subtotal − discount + shipping (+ tax when exclusive); IX (status, placed_at); IX customer_id; IX lower(email); IX placed_at |
| `order_items` | order_id, variant_id, product_id, sku, name_en, name_ar, size, unit_price_fils, qty, discount_fils, tax_fils, line_total_fils | FK order CASCADE-never (RESTRICT); FK variant SET NULL (snapshot survives); CHECK qty > 0 |
| `order_status_history` | order_id, field (`status`/`payment_status`/`fulfilment_status`), from_value, to_value, actor_type, actor_id, note, created_at | append-only; IX (order_id, created_at) |
| `order_notes` | order_id, admin_user_id, body, created_at | internal only |
| `invoices` | order_id, number (sequential per year, gap-free via locked counter row), issued_at, seller_trn, pdf_media_id | UQ number; UQ order_id |

### 3.6 Payments
| Table | Key columns | Constraints and indexes |
|---|---|---|
| `payments` | order_id, provider, provider_payment_id, method, amount_fils, currency, status (`created`/`pending`/`authorized`/`captured`/`failed`/`cancelled`/`expired`), idempotency_key, failure_code, created_at, captured_at | UQ (provider, provider_payment_id); UQ idempotency_key; IX (order_id) |
| `payment_events` | provider, provider_event_id, payment_id, type, signature_valid, payload (JSONB, card data never present), received_at, processed_at, error | UQ (provider, provider_event_id) — dedupes webhooks |
| `refunds` | payment_id, order_id, amount_fils, reason, status (`requested`/`pending`/`succeeded`/`failed`), provider_refund_id, admin_user_id, idempotency_key, created_at | CHECK amount > 0; UQ idempotency_key; trigger: sum(succeeded+pending) ≤ captured amount |
| `idempotency_keys` | scope, key, request_hash, response (JSONB), created_at, expires_at | UQ (scope, key) |

### 3.7 Shipping
| Table | Key columns | Constraints and indexes |
|---|---|---|
| `shipping_zones` | name (L), emirates[], areas[], active | — |
| `delivery_methods` | code (`standard`/`express`/`same_day`/…), name (L), active | UQ code |
| `shipping_rates` | zone_id, method_id, price_fils, free_above_fils, min_order_fils, eta_min_days, eta_max_days, eta_text (L), cod_allowed, cod_fee_fils, active | UQ (zone_id, method_id) |
| `shipping_providers` | code, name, adapter (`manual`/`aramex`/…), mode (`manual`/`api`), credentials_ref (env var name, never the secret), active, capabilities (JSONB) | UQ code |
| `shipments` | order_id, provider_id, mode, status (`pending`/`label_created`/`picked_up`/`in_transit`/`out_for_delivery`/`delivered`/`failed`/`returned`/`cancelled`), tracking_number, tracking_url, label_media_id, eta, provider_shipment_id, cod_amount_fils, created_by | UQ (provider_id, provider_shipment_id); IX tracking_number; IX (order_id) |
| `shipment_items` | shipment_id, order_item_id, qty | supports split shipments |
| `tracking_events` | shipment_id, provider_event_id, status, description, location, occurred_at, source (`api`/`webhook`/`manual`) | UQ (shipment_id, provider_event_id) |

### 3.8 Promotions and reviews
| Table | Key columns | Constraints and indexes |
|---|---|---|
| `promotions` | code (nullable for automatic), type (`percent`/`fixed`/`free_shipping`), value (bp or fils), scope (`all`/`products`/`categories`/`brands`), min_subtotal_fils, starts_at, ends_at, usage_limit, per_customer_limit, used_count, stackable, active | UQ upper(code) where not null; CHECK percent ≤ 10000 bp |
| `promotion_targets` | promotion_id, target_type, target_id | — |
| `promotion_redemptions` | promotion_id, order_id, customer_id, email, amount_fils | UQ (promotion_id, order_id); usage counted in the order transaction |
| `reviews` | product_id, customer_id, order_id, rating, title, body, locale, status (`pending`/`approved`/`rejected`) | CHECK 1 ≤ rating ≤ 5; UQ (customer_id, product_id); requires a delivered order |

### 3.9 Content and settings
`pages` (L title/blocks/seo, status, versions), `homepage` (global, ordered blocks), `banners`,
`announcement_bar`, `faqs`, `stockists`, `redirects` (UQ from_path), `site_settings` (contact,
WhatsApp, social, footer), `tax_settings` (enabled, rate_bp, prices_include_tax, trn),
`marketing_tags` (GTM id, GA4 id, Meta pixel id, TikTok id, Google Ads id — public ids only).

### 3.10 Admin, security, operations
| Table | Key columns | Constraints and indexes |
|---|---|---|
| `admin_users` (auth) | email, name, mfa_secret (encrypted), mfa_enabled, last_login_at, disabled | UQ lower(email) |
| `roles` | name, description, is_system | UQ name |
| `role_permissions` | role_id, permission (e.g. `orders.refund`) | UQ (role_id, permission) |
| `admin_users_roles` | admin_user_id, role_id | UQ pair |
| `audit_logs` | actor_id, actor_email, action, resource, resource_id, changes (JSONB, secrets stripped), request_id, ip_truncated, created_at | append-only; IX (resource, resource_id), IX created_at |
| `notifications` | channel, template, locale, to_hash, order_id, status, provider_message_id, error, created_at, sent_at | IX (status, created_at) |
| `rate_limits` | key, window_start, count | UQ (key, window_start); pruned hourly |
| `payload_jobs` | Payload's job queue | — |

### 3.11 Analytics
| Table | Key columns | Notes |
|---|---|---|
| `analytics_sessions` | id (uuid), anonymous_id, customer_id, started_at, landing_path, referrer_host, utm_*, device_type, country, locale | anonymous_id is a random first-party id, set only with analytics consent |
| `analytics_events` | id (bigint), session_id, name, occurred_at, path, product_id, variant_id, value_fils, qty, search_term, order_id | **partitioned by month** on occurred_at; IX (name, occurred_at) per partition |
| `analytics_daily` | day, metric, dimension, value | aggregates kept indefinitely |

## 4. Order, payment and fulfilment states

```mermaid
stateDiagram-v2
  [*] --> pending_payment
  pending_payment --> paid: verified payment
  pending_payment --> cancelled: failed / expired / customer cancelled
  pending_payment --> confirmed: COD order accepted by admin
  paid --> processing
  processing --> confirmed
  confirmed --> shipped
  shipped --> delivered
  paid --> cancelled: with refund
  processing --> cancelled: with refund
  confirmed --> cancelled: with refund
  delivered --> refunded: full refund
  delivered --> partially_refunded
  partially_refunded --> refunded
```

Transitions are allowed only through the orders service; every transition writes
`order_status_history` in the same transaction. Invariants checked by tests and DB triggers:
- `payment_status = 'paid'` ⇒ at least one `payments` row with status `captured` and summed amount =
  order total.
- `status = 'shipped'` ⇒ at least one shipment exists.
- Refund total ≤ captured total.

## 5. Concurrency and integrity mechanisms
- **Stock reservation**: `UPDATE inventory_levels SET reserved = reserved + $qty WHERE variant_id = $v AND on_hand - reserved >= $qty RETURNING …` inside the checkout transaction; zero rows ⇒ out of stock. Commit on paid: `on_hand -= qty, reserved -= qty` + movement row. Release on failure/expiry (job every minute; reservation TTL configurable, default 30 min).
- **Order numbers**: Postgres sequence → no duplicates under concurrency.
- **Invoice numbers**: locked counter row per year → gap-free.
- **Idempotency**: checkout, payment start, refund and admin bulk actions take an `Idempotency-Key`; stored with request hash; replay returns the stored response; mismatched body ⇒ 409.
- **Webhooks**: unique `(provider, provider_event_id)`; processing re-reads state and applies only valid transitions, so duplicates and out-of-order events are harmless.
- **Promotion limits**: usage counted with `UPDATE promotions SET used_count = used_count + 1 WHERE id = $1 AND (usage_limit IS NULL OR used_count < usage_limit)` in the order transaction.
- **Optimistic locking** for admin edits of orders (`updated_at` check) to avoid lost updates.

## 6. Index strategy
Indexes come from known queries: storefront listing (status, sort, category rels), product by slug,
search (trigram on localized names), cart by token, orders by status/date/customer/email/number,
payments by provider id, shipments by tracking number, audit by resource, analytics by name/time
within partitions. `pg_stat_statements` is enabled; slow queries (> 200 ms) are logged and reviewed
before adding more indexes.

## 7. Migration strategy
- Payload generates migrations from collection changes (`payload migrate:create`); constraints,
  triggers, partitions and sequences that Payload cannot express are added in **hand-written
  migrations** in the same folder. All are reviewed in the PR.
- Development may use schema push against a throwaway local DB; **staging and production only run
  migrations**, never push.
- Release order: backup → `payload migrate` (in a one-off container) → start new app version.
  Migrations are **expand → migrate data → contract**: never drop or rename a column in the same
  release that stops using it, so the previous app version can still run during rollback.
- Each migration has a `down`; destructive `down`s are documented and require a fresh backup.
- CI runs all migrations from an empty database and against a copy of the previous schema.

## 8. Data retention (proposed — needs legal confirmation, see SECURITY.md)
| Data | Retention |
|---|---|
| Orders, invoices, payments, refunds | 5 years minimum (UAE VAT record keeping — to confirm with the client's accountant) |
| Customer accounts | Until deletion request; then anonymize (keep order financials, remove name/phone/address) |
| Guest order personal data | Same as orders; anonymize on request where legally allowed |
| Abandoned carts | 90 days |
| Analytics raw events | 13 months; daily aggregates indefinitely |
| Audit logs | 2 years |
| Webhook payloads | 1 year |
| Backups | see BACKUP_RECOVERY.md |
