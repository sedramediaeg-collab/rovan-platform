# ROVAN platform — rules for every change

Read `docs/ENGINEERING_STANDARDS.md` before any major feature. Summary of the non-negotiables:

## Process
- Plan before coding a major module: purpose, user journey, failure cases, security risks, DB changes, API contract, validation, acceptance criteria, tests.
- Ask before deciding business rules that affect architecture, payments, customer data or operations. Minor unknowns: safe configurable default + document it.
- Simplest design that meets the requirement. No overengineering.
- Never invent brand, product or medical claims. Product content comes only from the client brief / admin.
- Never push, merge, open a PR or deploy without the agency's approval. Work on branches; one PR per step.

## Data
- Every schema change ships as a reviewed, version-controlled migration in `src/migrations`. No manual production DB changes.
- Money is integer fils (100 = 1 AED). Never floating point. Totals are always recalculated on the server.
- Order items store a snapshot of name, SKU, size and unit price. Old orders never read current prices.
- Critical writes (checkout, payment confirmation, stock, refunds) run inside DB transactions and are idempotent.
- Timestamps in UTC (`timestamptz`); display in the user's timezone (Asia/Dubai by default).
- Catalog records are archived, not deleted. Only a Super Admin can hard-delete.
- Never delete or overwrite production data from scripts. The seed refuses to run in production.
- Paginate lists; avoid N+1 (use `depth`/`select` deliberately); add indexes for real query patterns.

## Security
- Every rule is enforced on the server (Payload access control / hooks), never only in the UI.
- Least privilege per role. Verify ownership for customer data (no IDOR). Roles can only be changed by a Super Admin.
- Validate all input server-side (Payload field validation + Zod for custom endpoints).
- No secrets in code or the repo; `.env` is gitignored. Never log secrets, tokens or card data. No raw card data stored, ever.
- Payment success is only trusted from the provider's verified server-side confirmation (signed webhook or API lookup).
- Webhooks: verify signature, dedupe by event id, process idempotently.
- Rate-limit login, password reset, checkout, promo codes and forms.

## Integrations
- Payments and shipping carriers sit behind adapter interfaces (`PaymentProvider`, `ShippingCarrier`). Providers are not chosen yet; nothing may hard-code one.

## Languages
- Locales: `en` (default) and `ar` (RTL), both at launch. Arabic is designed natively, not mirrored.
- Design follows the client brief: Rovan palette, heavy Grotesk headlines, IBM Plex Sans body.
- Architecture source of truth: `docs/` (see `docs/README.md`). Phase 1 must be approved before development.
