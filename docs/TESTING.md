# ROVAN — Testing strategy and acceptance criteria

Status: **Phase 1 draft for review.** Results are recorded here per phase; nothing is reported as
passing unless it was run.

## 1. Test levels
| Level | Tool | Scope | Runs |
|---|---|---|---|
| Unit | Vitest | pricing, discounts, VAT, shipping rate selection, state machines, validation schemas, permission checks, phone/address normalization (incl. Arabic-Indic digits) | every PR |
| Integration | Vitest + real PostgreSQL (CI service) | services against the DB: checkout transaction, reservations, webhooks with fake providers, refunds, migrations from empty DB, access control per collection | every PR |
| Authorization suite | Vitest | every role × every endpoint/collection operation → expected allow/deny; IDOR tests for customer resources | every PR |
| E2E | Playwright (Chromium, WebKit, mobile viewports: iPhone 13/SE, Pixel 7, iPad) | customer and admin journeys in **English and Arabic**, RTL layout assertions, visual snapshots of key pages | every PR (smoke) / nightly (full) |
| Accessibility | axe-core in Playwright + manual keyboard/screen reader passes (VoiceOver, NVDA) per major page | WCAG 2.2 AA | nightly + before release |
| Performance | Lighthouse CI (lab), real-user Core Web Vitals (web-vitals → analytics) | LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1 at the 75th percentile | PR (lab) + production (field) |
| Load / concurrency | k6 | 50 concurrent buyers on the last units of a SKU; webhook storms; checkout p95 | Phase 9 + before campaigns |
| Security | pnpm audit/OSV, gitleaks, CodeQL/Semgrep, OWASP ZAP baseline on staging, upload fuzz cases | — | PR + weekly + pre-release |
| Sandbox | Chosen payment provider and carrier sandboxes | real integration behaviour | staging, before go-live |

## 2. Journeys (E2E, both languages)
**Customer**: browse → filter → search (EN and AR terms) → product → add to cart → change quantity →
promo → checkout as guest → pay (fake provider: success) → confirmation → email captured → track order
→ delivery update. Plus: account registration, sign-in, reorder, wishlist, password reset, language
switch mid-checkout keeps cart.

**Admin**: login with MFA → create product (EN + AR) → upload images → variant + price → stock →
publish → place order → confirm → create shipment (manual) → tracking → delivered → partial refund →
edit homepage section with preview → publish → analytics view → export CSV.

## 3. Edge cases (must have automated tests)
Empty cart checkout · invalid/expired/limit-reached coupon · out-of-stock at add and at checkout ·
concurrent purchase of the last unit (exactly one succeeds) · payment timeout/expiry releases stock ·
duplicate webhook (processed once) · out-of-order webhooks · double-click checkout (one order) ·
network drop after payment (order still confirmed via reconciliation) · expired session mid-checkout
(cart preserved) · unauthorized access to admin/other customers' orders (404/403) · invalid uploads
(wrong type, renamed executable, huge dimensions, SVG with script) · failed email delivery (retried,
logged, order unaffected) · carrier API failure (falls back to manual, alert) · price changed between
cart and checkout (customer informed) · refund greater than captured (rejected).

## 4. Acceptance criteria by module (summary)
| Module | Accepted when |
|---|---|
| Catalog | All 11 approved products render in EN and AR with the brief's content; filters and search return correct results; draft/archived invisible to public; mixing rules only show approved pairs. |
| Cart | Totals equal server calculation in all tests; stock limits enforced; guest cart merges on sign-in. |
| Checkout | Guest checkout ≤ 3 sections; all validation errors localized and accessible; idempotent; no order is paid without verified provider confirmation. |
| Inventory | Concurrency test passes 100/100 runs; every stock change has a movement row. |
| Payments | Fake-provider suite green (success, fail, delay, duplicate, late success, refund); sandbox run of chosen provider documented. |
| Shipping | Manual flow complete; fake-carrier suite green for each capability on/off. |
| Admin & permissions | Authorization suite green; MFA enforced; audit entries for every sensitive action. |
| CMS | Editors change homepage, pages, FAQs with draft/preview/publish and versions, in both languages. |
| Analytics | Event catalogue verified in GTM preview and first-party table; dashboard numbers match SQL checks on seeded orders. |
| SEO | Valid sitemap, hreflang pairs, canonical, Product + Breadcrumb JSON-LD validated; old URLs 301. |
| Accessibility | No axe violations (serious/critical) on key pages; keyboard-only checkout possible in EN and AR. |
| Performance | Lab targets met on mobile profile; field data collected after launch. |
| Backups | Restore test succeeded and timed. |

## 5. Results log
| Date | Phase | Suite | Result | Notes |
|---|---|---|---|---|
| 2026-12-17 | Stack spike | Manual API checks on scaffold: anonymous create denied, draft hidden from public, variant cannot be activated without SKU/price, self-pairing rejected, marketing role cannot edit catalog or escalate own role, locale fallback | Passed (manual, not yet automated) | Spike code only |
| 2026-12-18 | Security hardening PR | Vitest unit: audit diff (7), secure upload (5) | **12/12 passed** | `pnpm test` |
| 2026-12-18 | Security hardening PR | Typecheck; migrations from an empty DB (3/3) + seed | Passed | `rovan_ci` database |
| 2026-12-18 | Security hardening PR | Manual API: product edit writes one audit row with only the changed field, actor, truncated IP, request id; password change logged as `[changed]` with no hash/salt; audit log cannot be created, edited or deleted through the API even by Super Admin (403); anonymous read 403; anonymous product create 403; no CORS header for a foreign origin; security headers present on `/en` | Passed (manual) | Dev server; `unsafe-eval` appears in dev CSP only |
| 2026-12-18 | Phase 2 | Vitest unit: API contracts (25), state machines (16), permission matrix (6) | **47/47 passed** | `pnpm test` on branch `phase-2/architecture-db` |
| 2026-12-18 | Phase 2 spike | Money CHECK via `afterSchemaInit`: migration generated with the constraint; DB rejected `-1` and `12.5`, accepted `12500`; second `migrate:create` found no schema drift | Passed (manual, spike code discarded) | Basis for ADR-12 |
| 2026-12-18 | Phase 2 (update) | Vitest unit after the phone change (any-country mobiles, +971 default) | **48/48 passed** | `pnpm test` |
