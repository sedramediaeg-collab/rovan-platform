# ROVAN — Database design

Status: **v1.0, frozen in Phase 2 (2026-12-18).** PostgreSQL 16. From here on, every schema change
is a migration plus a PR that updates this file and says why.

## 1. Conventions
- Tables and columns `snake_case`; tables plural. Primary keys `id` (`integer` identity for Payload
  collections; `bigint` for high-volume tables such as analytics events).
- Payload stores localized fields in `<table>_locales` (one row per locale), arrays in child tables,
  and relationships in `<table>_rels` with real foreign keys. Business-critical columns that need
  constraints are kept as **plain, non-localized columns** on the main table.
- Money: **integer fils** (100 = 1 AED) plus a `currency` column on financial tables. Never
  `float`/`real`. Money columns end in `_fils`. Refunds and adjustments are positive amounts with a
  direction column. Percentages as basis points (`integer`, 1500 = 15%). Physical type: see §2.1.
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

Admin roles are a fixed list in code (§2.1), so `ROLES` and `ROLE_PERMISSIONS` in the diagram are
not tables: `users.roles` holds the role names.

## 2.1 Physical implementation (frozen in Phase 2)

These decisions turn the logical design into what Payload and PostgreSQL actually create. Each one
was checked against Payload 3.97 / `@payloadcms/db-postgres` before freezing.

| Topic | Decision | Why |
|---|---|---|
| Money column type | Payload `number` fields are stored as `numeric`. Every money column gets `CHECK (col >= 0 AND col = trunc(col))` so it can only hold whole fils. Constraints are declared in `afterSchemaInit` (Drizzle `check`), so `payload migrate:create` writes them into migrations and keeps them in its snapshot. **Verified in a Phase 2 spike:** the generated migration contained the CHECK, the database rejected `-1` and `12.5`, accepted `12500`, and a second `migrate:create` found no drift. | `numeric` is exact, so no rounding errors; the CHECK gives the same guarantee as an integer column without fighting Payload's column mapping. Values stay far below 2^53, so JavaScript numbers are safe. |
| Which tables are Payload collections | Everything an admin views or edits: catalog, media, customers, addresses, orders, order items, payments, refunds, shipments, tracking events, inventory levels, promotions, reviews, CMS, settings, audit log. | Admin UI, access control, versions and audit hooks for free. |
| Which tables are plain SQL (Drizzle, `beforeSchemaInit` + hand-written migrations) | `carts`, `cart_items`, `stock_reservations`, `idempotency_keys`, `rate_limits`, `analytics_sessions`, `analytics_events` (monthly partitions), `analytics_daily`, `order_number_seq` (sequence), `invoice_counters`. | High write volume, partitioning or locking patterns that Payload can't express, and no admin editing. They are shown in the admin through read-only custom views. |
| Delete protection | Payload creates foreign keys `ON DELETE SET NULL` by default. Instead of fighting that, protected tables get a `BEFORE DELETE` trigger that raises an error: `orders`, `order_items`, `payments`, `payment_events`, `refunds`, `invoices`, `inventory_movements`, `order_status_history`, `audit_logs`. Their Payload `delete` access is also `false`. | Two independent layers: the API refuses, and the database refuses even a mistaken SQL statement. |
| Append-only tables | `BEFORE UPDATE` trigger raises on `inventory_movements`, `order_status_history`, `consents`, `audit_logs` (except setting `actor_id` to NULL), and `payment_events` (except `processed_at` and `error`). | History can't be rewritten. |
| Admin roles | Six fixed roles stored in `users.roles` (Payload `select`, `hasMany`). Permissions are a matrix in code: `src/access/permissions.ts`, tested against SECURITY.md §4. No `roles` / `role_permissions` tables. | The client spec defines the six roles. A code matrix is reviewed in PRs and tested; editable roles can be added later if the client asks. |
| Admin vs customer accounts | Admins stay in the `users` collection (Payload's admin auth). Customers are a separate `customers` auth collection with no admin access. | ADR-9. |
| Locales | `en` and `ar` only (D-1). | Decided 2026-12-18. |
| Order number | Postgres sequence starting at 100001, formatted `RVN-100001`. | No duplicates under concurrency. |
| IDs | Payload `serial` integer ids for collections; `bigint` identity for `analytics_events`; random tokens (not ids) for anything a customer holds (cart, confirmation, reset). | Ids are never used as secrets. |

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
| `users` (admin auth) | email, name, roles (fixed list, §2.1), mfa_secret (encrypted), mfa_enabled, last_login_at, disabled | UQ lower(email); admins are disabled, never deleted |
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

Frozen in Phase 2. The source of truth is `src/modules/orders/stateMachine.ts`, which also says
**who** may make each move (`system`, `admin`, `customer`); tests check that terminal states have
no exits and every state is reachable. Refunds are a **payment** status, not an order status.

**Order status**
```mermaid
stateDiagram-v2
  [*] --> pending_payment
  pending_payment --> paid: system only, verified provider event
  pending_payment --> confirmed: admin accepts a COD order
  pending_payment --> cancelled: failed / expired / customer or admin cancel
  paid --> processing
  processing --> confirmed
  confirmed --> shipped: first shipment created
  shipped --> delivered
  paid --> cancelled: admin, refund required
  processing --> cancelled: admin
  confirmed --> cancelled: admin
```

**Payment status:** `unpaid` or `cod_due` → `authorized` / `paid` / `failed` → `partially_refunded` →
`refunded`; `cod_due` → `cod_collected`; `voided` for cancelled unpaid orders. Only the system (a
verified provider event) can set `paid` on a card payment; only an admin can mark COD collected.

**Fulfilment status:** `unfulfilled` → `partially_shipped` / `shipped` → `delivered` or
`delivery_failed` (re-attempt or `returned`); `cancelled` if nothing shipped.

**Shipment status** (per shipment): `pending` → `label_created` → `picked_up` → `in_transit` →
`out_for_delivery` → `delivered`, with `failed`, `returned` and `cancelled`. Carrier adapters map
their own codes onto these.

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

### 7.1 Migration plan from the current scaffold (runs in Phase 4)
There is no production data yet, so these can be ordinary migrations. They run in this order, each in
its own PR:
1. **Locales:** `en` / `ar-AE` / `ar-SA` → `en` / `ar`. Copy any `ar-AE` rows to `ar` (`ar-SA` rows
   are dropped; they only hold test data), then change the `_locales` enum.
2. **Roles:** add `marketing_manager` and `analytics_viewer`; existing `marketing_viewer` users become
   `analytics_viewer`; remove `marketing_viewer`. Switch access functions to `src/access/permissions.ts`.
3. **Money:** `variants.price` / `compare_at_price` → `price_fils` / `compare_at_fils` with the CHECKs
   from §2.1 (expand: add new columns, copy, switch code; contract: drop old columns next release).
   Variant rules: `compare_at_fils > price_fils`, active ⇒ SKU + price, one default per product.
4. **Protection triggers** (§2.1) as one hand-written migration with tests that try to delete and
   update protected rows.
5. **New collections and tables** module by module: inventory, customers, carts, orders, payments,
   shipping, promotions, CMS, analytics.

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
