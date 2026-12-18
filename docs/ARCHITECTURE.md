# ROVAN — System architecture and technology decisions

Status: **Phase 1 draft for review.**

## 1. Shape of the system

A **modular monolith**: one TypeScript application (storefront + API + admin) backed by one
PostgreSQL database, deployed as containers on the client-owned VPS. Integrations (payments,
shipping, email, analytics) sit behind interfaces so they can be added or replaced without touching
checkout or order logic. This is the simplest design that meets the requirements; microservices are
not justified at this scale (see section 6 for when that changes).

```mermaid
flowchart LR
  subgraph Client
    B[Browser - EN / AR]
    A[Admin users]
  end
  subgraph Edge
    CF[Cloudflare DNS, CDN, WAF - D-18]
  end
  subgraph VPS[Hostinger VPS - Docker]
    C[Caddy reverse proxy<br/>TLS, HSTS, rate limits]
    subgraph APP[Next.js + Payload app]
      SF[Storefront - Server Components]
      API[Commerce API - route handlers]
      ADM[Admin + CMS - Payload]
      DOM[Domain modules<br/>catalog, cart, pricing, checkout,<br/>orders, inventory, payments,<br/>shipping, promotions, customers,<br/>content, analytics, audit]
      JOBS[Job runner - Payload Jobs]
    end
    PG[(PostgreSQL 16)]
    BK[Backup agent<br/>WAL archive + nightly dump]
  end
  subgraph External
    PSP[Payment provider - TBD]
    CAR[Shipping carrier - TBD]
    MAIL[Transactional email]
    OBJ[(Object storage - media + backups)]
    MKT[GA4 / GTM / Meta / TikTok / Google Ads]
    MON[Sentry + uptime monitor]
  end
  B --> CF --> C --> APP
  A --> CF
  SF --> DOM
  API --> DOM
  ADM --> DOM
  DOM --> PG
  JOBS --> PG
  DOM -->|adapter| PSP
  PSP -->|signed webhook| API
  DOM -->|adapter| CAR
  CAR -->|webhook| API
  JOBS --> MAIL
  DOM --> OBJ
  BK --> OBJ
  B -.consent-gated.-> MKT
  APP --> MON
```

### Module boundaries
Each domain module lives in `src/modules/<name>` with: types, service functions (the only code that
writes its tables), validation schemas (Zod), and tests. Payload collections describe storage and
admin UI; business rules live in services and are called from hooks, API routes and jobs.

| Module | Owns | Depends on |
|---|---|---|
| catalog | brands, lines, categories, products, variants, ingredients, routines, bundles | media |
| inventory | stock levels, reservations, movements | catalog |
| pricing | price, discount, shipping and VAT calculation (pure functions) | catalog, promotions, shipping, settings |
| cart | carts, cart items | catalog, pricing, inventory |
| checkout | orchestration: validate → price → reserve → create order → start payment | cart, pricing, inventory, orders, payments, shipping |
| orders | orders, items (snapshots), status histories, notes, invoices | — |
| payments | payment intents, transactions, refunds, webhook events, provider adapters | orders |
| shipping | zones, rates, methods, shipments, tracking events, carrier adapters | orders |
| promotions | discount codes, rules, redemptions | catalog |
| customers | customers, addresses, wishlists, consents | — |
| content | pages, homepage, banners, FAQs, settings, redirects | media |
| analytics | events, sessions, daily aggregates, marketing tag config | — |
| audit | append-only audit log | — |
| notifications | templates (per locale), outbound log | jobs |

## 2. Technology choices

| Concern | Choice | Why | Alternatives considered |
|---|---|---|---|
| Language | TypeScript end to end | One language for UI, API and admin; strong typing across the boundary. | — |
| Web framework | **Next.js (App Router)** | Server rendering for SEO and Core Web Vitals, built-in image optimization, per-locale routing, mature ecosystem, self-hostable (`output: standalone`). | Remix, Nuxt, Astro + separate API |
| Admin, CMS, data layer | **Payload CMS 3** (MIT, self-hosted, runs inside Next.js) | Gives a production-grade admin (auth, RBAC via access functions, field-level localization, drafts, versions, live preview, uploads, migrations) so effort goes into commerce logic, not CRUD screens. Code and data stay fully owned by the client; no hosted service. | Custom admin (months of extra work), Medusa (second admin + CMS), Strapi, Directus |
| Commerce logic | **Custom modules** on Payload's DB adapter | Payload's ecommerce plugin is beta and has no shipping, tax or discounts; owning this logic is the point of a custom platform. | Payload ecommerce plugin, Medusa |
| Database | **PostgreSQL 16** | Transactions, row locks, constraints, JSONB, full-text and trigram search, partitioning for analytics. | MySQL (Payload has no official adapter), MongoDB (weaker transactional guarantees for money) |
| ORM / SQL | Payload DB adapter (Drizzle) for CRUD; **hand-written SQL in transactions** for stock, payments and order numbers | Explicit control where concurrency matters. | — |
| Auth | Payload auth: admin users and customers as **separate** collections | Hashing PBKDF2-SHA256 600k iterations (OWASP level), lockout, HTTP-only cookies, verification and reset flows. TOTP MFA added for admins. | Auth.js, Clerk (external dependency) |
| Background jobs | **Payload Jobs Queue** (Postgres-backed) | Emails, reservation expiry, webhook retries, aggregation, carrier sync without Redis. | BullMQ + Redis (add if volume requires) |
| Search | PostgreSQL full-text + `pg_trgm` per locale | Small catalog; no extra service. | Meilisearch / Algolia (if catalog grows to thousands) |
| Caching | Next.js data cache with tag revalidation on publish; CDN for static assets and images | Fast pages without stale prices: price/stock read uncached at cart and checkout. | Redis (later, multi-instance) |
| File storage | S3-compatible object storage (recommend Cloudflare R2, D-8) via Payload storage adapter | Media survives server loss, cheap egress, signed URLs for private files (invoices). | VPS disk |
| Payments | `PaymentProvider` interface + one adapter per provider using its **official SDK** | First adapter: Stripe (D-2, decided 2026-12-18); others can be added behind the same interface. | — |
| Shipping | `ShippingCarrier` interface + manual mode | Carrier not chosen (D-4). | — |
| Email | Provider behind `EmailSender` interface (Resend, Postmark or Amazon SES) | Deliverability, templates per locale. | — |
| Analytics | First-party event table + consent-gated GTM/GA4/Meta/TikTok | Real business numbers independent of ad blockers; marketing tags only with consent. | GA4-only dashboard |
| Monitoring | Sentry (errors, performance), uptime checks, structured JSON logs (pino) with request ids | — | — |
| Tests | Vitest (unit/integration), Playwright (E2E, both locales, RTL), k6 (concurrency/load) | — | — |
| CI/CD | GitHub Actions → container image in GHCR → deploy over SSH to the VPS | Builds off the small VPS; reproducible releases; rollback = previous image tag. | Building on the server |
| Edge | Caddy (auto TLS) on the VPS; Cloudflare in front (D-18) | — | Nginx |

## 3. Key architecture decisions (ADR summary)

| # | Decision | Status |
|---|---|---|
| ADR-1 | Modular monolith on Next.js + Payload + PostgreSQL | Approved (2026-12-17) |
| ADR-2 | Money as integer minor units (fils) with CHECK constraints; currency code stored alongside (physical type in ADR-12) | Approved (2026-12-18, Phase 1) |
| ADR-3 | Separate statuses for order, payment and fulfilment, each a state machine with history tables | Approved (2026-12-18, Phase 1) |
| ADR-4 | Stock reservation with conditional `UPDATE … WHERE available >= qty` in a transaction; ledger of movements | Approved (2026-12-18, Phase 1) |
| ADR-5 | Payments only via hosted or tokenized provider UI (PCI SAQ A scope) | Approved (2026-12-18, Phase 1) |
| ADR-6 | Webhooks: verify signature → store raw event (unique provider event id) → process in a job, idempotently | Approved (2026-12-18, Phase 1) |
| ADR-7 | Shipping per order: `manual` or a carrier adapter; capabilities discovered from the adapter | Approved (2026-12-18, Phase 1) |
| ADR-8 | Locales: `en` + `ar` (decided 2026-12-18) with field-level localization, `ar` falling back to `en` per field; shared slugs | Approved |
| ADR-9 | Admin users and customers in separate auth collections; MFA for admins | Approved (2026-12-18, Phase 1) |
| ADR-10 | First-party analytics events, monthly partitions, 13-month raw retention, daily aggregates kept | Approved (2026-12-18, Phase 1) |
| ADR-11 | Deploy as Docker Compose on the client's VPS; images built in CI | Approved (2026-12-18, Phase 1) |
| ADR-12 | Money stored in Payload `number` (`numeric`) columns holding whole fils, guarded by `CHECK (col >= 0 AND col = trunc(col))` declared in `afterSchemaInit` (verified in a spike) | Proposed (Phase 2) |
| ADR-13 | Six fixed admin roles at launch; permission matrix in code (`src/access/permissions.ts`) with tests; no role tables. A custom-role screen can be added after launch | Approved (2026-12-18) |
| ADR-14 | High-volume or lock-heavy tables (carts, reservations, idempotency, rate limits, analytics) are plain SQL tables, not Payload collections | Proposed (Phase 2) |
| ADR-15 | Database triggers block deletes on financial/history tables and updates on append-only tables, on top of API access rules | Proposed (Phase 2) |
| ADR-16 | API contracts as Zod schemas in `src/modules/*/schemas.ts` (strict objects, unknown keys rejected); state machines in `src/modules/orders/stateMachine.ts` | Proposed (Phase 2) |

## 4. Request flows

### Checkout (simplified)
```mermaid
sequenceDiagram
  participant U as Shopper
  participant S as Server (checkout service)
  participant DB as PostgreSQL
  participant P as Payment provider
  U->>S: POST /api/checkout (cart token, address, method, idempotency key)
  S->>DB: BEGIN; lock cart; re-price on server; reserve stock (conditional update)
  S->>DB: create order (pending_payment) + item snapshots + payment intent; COMMIT
  S->>P: create hosted payment session (amount from DB, intent id as reference)
  S-->>U: redirect URL / client token
  U->>P: pays on provider page
  P-->>S: signed webhook (payment succeeded)
  S->>DB: store event (unique id) → job verifies with provider API → BEGIN; mark paid; commit reservation to sale; history; COMMIT
  S-->>U: confirmation page polls order status (never trusts redirect alone)
```

## 5. Internationalization
- Locale in the URL; `hreflang` alternates for every page; `x-default` → English.
- Field-level localization in Payload; a missing Arabic field falls back to English and is flagged in
  the admin as untranslated (so it is never silently published half-translated).
- Layout uses CSS logical properties (`margin-inline-start`, etc.) so RTL is native, not mirrored
  overrides; direction-aware icons and carousels.
- All UI strings, validation messages and emails come from per-locale message files.
- Prices formatted with `Intl.NumberFormat` per locale; dates stored UTC, shown in Asia/Dubai.

## 6. When to scale or split
Stay a single app until one of these is true, then act on that one only:
- Sustained CPU > 70% or p95 latency > 500 ms on checkout → second app instance behind Caddy +
  Redis for cache/rate limits (larger VPS first).
- Analytics writes affect checkout latency → move event ingestion to a separate worker/queue.
- Catalog > ~5,000 SKUs or advanced search needs → Meilisearch.
- Multiple storefronts/markets with separate teams → consider splitting the admin API.
