# ROVAN — Project status and implementation plan

Updated: 2026-12-18. **Current phase: 3 — UX/UI & design system (plan in review, see PHASE_3_PLAN.md).** Phases 1 and 2 approved and merged 2026-12-18.

## 1. Done
- Discovery of the client brief, rovan.ae, design references; discovery report.
- Phase 1 architecture package (this `docs/` folder).
- Stack spike on `main` (Next.js 16 + Payload 3 + PostgreSQL, catalog collections, seed of the 11
  approved products) — used to validate the stack. It uses three locales (`en`, `ar-AE`, `ar-SA`);
  this will be changed to `en` + `ar` in Phase 4 following decision D-1.
- Parked (not pushed): security hardening branch `chore/engineering-standards` — audit log, upload
  checks, security headers, CSRF/CORS, Super-Admin-only deletes. Will be reviewed after approval.

## 2. Phases, dependencies and estimates
Estimates are **rough, for one senior full-stack developer with AI assistance**, and depend on client
inputs arriving on time. They will be refined at the start of each phase.

| Phase | Objective | Main deliverables | Depends on | Estimate |
|---|---|---|---|---|
| 1 Discovery & requirements | Shared understanding | This package, decisions D-1…D-18 | Agency review | **done** (approved 2026-12-18) |
| 2 Architecture & DB design | Frozen schema and contracts | Final ERD, migrations plan, Zod contracts, ADRs approved | Phase 1 approval | **done** (merged 2026-12-18) |
| 3 UX/UI & design system | Look and flows approved | Design tokens (Rovan palette, Grotesk + IBM Plex Sans, Arabic font pairing), components, key page designs EN + AR (home, listing, product, cart, checkout, account, admin dashboard home) | Font name/files, logo SVGs, hero photos | 2–3 weeks |
| 4 Backend & core commerce | Working commerce engine | Catalog (en/ar), inventory, cart, pricing, checkout, orders, customers, promotions, fake payment/carrier adapters, tests | Phase 2; prices/SKUs for realistic tests | 4–5 weeks |
| 5 Frontend & bilingual experience | Storefront | All pages EN + AR, RTL, search, account, tracking, SEO basics | Phases 3–4; Arabic content | 3–4 weeks |
| 6 Admin dashboard & CMS | Operable business | Roles/MFA, order ops, shipping manual mode, inventory, CMS, exports, dashboard | Phase 4 | 2–3 weeks (overlaps 5) |
| 7 Payment & shipping integrations | Real money and delivery | Chosen payment adapter(s), COD, chosen carrier adapter, sandbox certification | **D-2, D-4 decided + merchant accounts approved** | 1–2 weeks per provider |
| 8 Analytics, SEO & marketing | Measurable growth | Event layer, consent, GTM/GA4/Meta/TikTok/Ads, dashboard analytics, sitemap/hreflang/schema, redirects | Tag IDs, consent text | 1–2 weeks |
| 9 Security & QA | Release confidence | Full test suites, ZAP, load test, accessibility pass, nonce CSP, fixes | All above | 2 weeks |
| 10 Deployment & handover | Live store | Production on VPS, backups + restore test, monitoring, DNS cut-over, admin training, runbooks | Domain/DNS access, VPS decision, legal pages | 1 week |

Indicative total: **~4–5 months** elapsed, mostly driven by Phases 3–6 and by client inputs for
Phase 7.

## 3. Blockers and inputs needed from the client
See `REQUIREMENTS.md` §5 (missing information) and §6 (decisions). The critical path items are:
prices/SKUs, payment provider + merchant account, carrier contract, VAT status, legal texts, headline
font, logo files, Arabic content, domain/DNS access.

## 4. Risks
| Risk | Impact | Mitigation |
|---|---|---|
| Payment merchant approval takes weeks | Launch delay | Stripe chosen (D-2); client opens and verifies the Stripe UAE account now; build on a fake adapter; COD as fallback |
| Arabic content late or machine-translated | Poor AR experience, brand risk | Translation owner named early; admin shows untranslated fields |
| KVM 1 under-sized | Slow pages, outages during campaigns | Load test in Phase 9; KVM 2 upgrade after development, before go-live (D-7); Cloudflare |
| Payload ecommerce plugin / Payload major updates | Rework | We don't depend on the beta plugin; pin versions; upgrade deliberately |
| Scope growth (B2B, journal, subscriptions) | Delay | Change requests tracked; out of launch scope by default |
| Legal/privacy requirements unclear | Compliance risk | Legal adviser review before launch |
