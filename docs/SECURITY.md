# ROVAN — Security architecture, threat model and permissions

Status: **Phase 1 draft for review.** This document lists controls and remaining risks. It does not
claim the system is secure; verification happens in Phase 9 and continuously.

## 1. Authentication model

| | Admin users | Customers |
|---|---|---|
| Store | `admin_users` collection | `customers` collection (separate; a customer session can never reach admin) |
| Password hashing | PBKDF2-HMAC-SHA256, 600,000 iterations, per-user salt (Payload default, OWASP-compliant) | same |
| Password policy | ≥ 12 chars, checked against a breached-password list (k-anonymity API or local list) | ≥ 10 chars, breached check |
| MFA | **TOTP required** for all admin roles (D-13); recovery codes (hashed); secret encrypted at rest | optional later |
| Session | HTTP-only, `Secure`, `SameSite=Strict` cookie; 8 h absolute, 1 h idle; server-side session record so logout and password change invalidate it | HTTP-only, `Secure`, `SameSite=Lax`; 30 days with rotation; server-side invalidation |
| Lockout | 5 failures → 15 min lock per account + IP rate limit | 10 failures → 15 min + IP rate limit |
| Email verification | invited by Super Admin; must set password + MFA on first login | required before account features; guest checkout unaffected |
| Reset | single-use token (hashed in DB), 1 h expiry, all sessions revoked after reset | same |
| Enumeration | generic messages for login, reset, register | same |

## 2. Authorization model
- **Permission-based RBAC.** Roles are sets of permissions; access functions in every collection and
  custom endpoint check a permission, never a role name. The six roles and their permissions are
  fixed in code (`src/access/permissions.ts`, ADR-13, frozen in Phase 2) and tested against the
  matrix in §4. Decided 2026-12-18: fixed roles at launch; a custom-role screen can be added after launch.
- **Field-level** access for sensitive fields (cost/financial fields, roles, MFA secrets, order
  totals and statuses are read-only — changed only through service endpoints).
- **Ownership** for customers: every query is scoped by `customer_id = session.customerId`; order
  tracking without login requires order number + matching email/phone. Unowned resources return 404.
- **Least privilege** for infrastructure: app DB user has no superuser/DDL rights in production
  (migrations run with a separate migration role); append-only tables revoke UPDATE/DELETE.

## 3. Admin dashboard modules
| Module | Contents |
|---|---|
| Overview | KPIs, sales trend, pending orders, low stock, alerts (failed webhooks, payment mismatches, failed deliveries) |
| Orders | list/search/filter, detail, status actions, refunds, notes, invoices, shipments, exports |
| Products | products, variants, categories, ingredients, routines, bundles, media, translations status |
| Inventory | levels, adjustments, movement history, low-stock report |
| Customers | profiles, orders, spend, segments, consents, data export/deletion requests |
| Shipping | zones, methods, rates, providers, shipments board, exceptions |
| Promotions | discount codes, automatic promotions, redemptions |
| Content (CMS) | homepage, pages, banners, announcement bar, FAQs, stockists, footer, contact, redirects |
| Marketing | tags (GTM/GA4/Meta/TikTok/Ads), newsletter subscribers, abandoned carts |
| Analytics | sales analytics, visitor analytics, funnels, exports |
| Settings | store settings, tax, payment providers (enable/order), admin users, roles, audit log |

## 4. Permission matrix (default roles; Super Admin has all)

| Permission | Store Mgr | Product Mgr | Order Mgr | Marketing Mgr | Analytics Viewer |
|---|:-:|:-:|:-:|:-:|:-:|
| catalog.read | ✓ | ✓ | ✓ | ✓ | ✓ |
| catalog.write (create/edit/publish/archive) | ✓ | ✓ | | | |
| catalog.delete (hard delete) | | | | | |
| media.upload | ✓ | ✓ | | ✓ | |
| inventory.read | ✓ | ✓ | ✓ | | ✓ |
| inventory.adjust | ✓ | ✓ | | | |
| orders.read | ✓ | | ✓ | | aggregated only |
| orders.update_status / note | ✓ | | ✓ | | |
| orders.cancel | ✓ | | ✓ | | |
| payments.refund | ✓ | | off unless Super Admin enables it (decided 2026-12-18) | | |
| shipping.manage | ✓ | | ✓ | | |
| shipping.configure (zones/rates/providers) | ✓ | | | | |
| customers.read (PII) | ✓ | | ✓ | | |
| customers.export / delete requests | ✓ | | | | |
| promotions.manage | ✓ | | | ✓ | |
| content.manage | ✓ | | | ✓ | |
| marketing.tags | ✓ | | | ✓ | |
| newsletter.export | ✓ | | | ✓ | |
| analytics.read | ✓ | | | ✓ | ✓ |
| reports.export | ✓ | | ✓ | ✓ | ✓ |
| settings.store / tax | ✓ | | | | |
| settings.payments | | | | | |
| users.manage / roles.manage | | | | | |
| audit.read | ✓ | | | | |

Blank = denied. Super-Admin-only: hard deletes, payment settings, admin users and roles.

## 5. Threat model (STRIDE, main assets: customer PII, payments/refunds, orders, stock, admin access, brand content)

| # | Threat | Where | Mitigations | Residual risk |
|---|---|---|---|---|
| S1 | Admin account takeover (phishing, reuse) | Admin login | MFA required, lockout, rate limits, breached-password check, short sessions, audit log, alerts on new-device login | Low |
| S2 | Customer account takeover | Account login | Rate limits, lockout, breached-password check, session revocation on reset | Medium (no customer MFA) |
| S3 | Forged webhook marks order paid | Payment webhook | Signature verification, timestamp check, then **re-fetch status from provider API** before any change | Low |
| T1 | Price/total tampering | Checkout | Server-side pricing only; client amounts ignored; amount check on payment confirmation | Low |
| T2 | Mass assignment (e.g. setting `status`, `roles`) | APIs | Zod schemas reject unknown keys; field-level access; status only via service endpoints | Low |
| T3 | Promo abuse (enumeration, over-use) | Promo endpoint | Rate limit, generic errors, atomic usage counters, per-customer limits | Low |
| R1 | Admin denies a refund/stock change | Admin | Append-only audit log with request ids; history tables | Low |
| I1 | IDOR on orders/addresses | Storefront API | Ownership scoping, random tokens for guest confirmation, 404 on foreign ids | Low |
| I2 | PII leak via logs/errors | Logging | Structured logs with redaction list; generic errors; no stack traces to clients | Low |
| I3 | Card data exposure | Checkout | Hosted/tokenized provider UI only; CSP restricts scripts on checkout | Low |
| I4 | SSRF via URL fields (e.g. image by URL, carrier URLs) | Admin | No server-side fetching of user-supplied URLs; carrier base URLs from config only; outbound allow-list | Low |
| I5 | XSS via CMS rich text or reviews | Storefront | Lexical rich text rendered to React (escaped); no raw HTML blocks; review text plain-only; CSP | Low |
| I6 | Malicious upload (SVG script, polyglot, decompression bomb) | Media | Content sniffing, extension allow-list, SVG sanitization check, size and pixel limits, random names, `Content-Security-Policy: sandbox` on files, uploads restricted to staff | Low |
| D1 | Bot traffic / credential stuffing / checkout spam | Edge + API | Cloudflare (D-18), Caddy and app rate limits, body size limits, timeouts, honeypots on forms; CAPTCHA (Turnstile) if abuse appears | Medium on KVM 1 |
| D2 | Stock exhaustion via reservations | Checkout | Reservation TTL, per-cart qty caps, rate limits per IP | Low |
| E1 | Privilege escalation by staff | Admin | Only Super Admin edits roles; permission checks server-side; tested | Low |
| E2 | Compromised dependency | Build | Lockfile, `pnpm audit` + OSV scan in CI, Dependabot, minimal dependencies, review of new packages | Medium |
| E3 | Server compromise | VPS | SSH keys only, no root login, firewall (80/443/SSH from allow-list), unattended security updates, containers as non-root, DB not exposed publicly | Medium |
| E4 | AI tooling with production access | Ops | No production secrets in agent sessions; deployments via CI with reviewed PRs | Low |

## 6. Controls checklist
- **Transport**: HTTPS only (Caddy auto-TLS), HSTS `max-age=31536000; includeSubDomains` (preload
  after stable), HTTP → HTTPS redirect, TLS 1.2+.
- **Headers**: CSP (storefront strict; checkout adds only the payment provider's domains; nonce-based
  scripts as target), `X-Content-Type-Options: nosniff`, `X-Frame-Options`/`frame-ancestors`,
  `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, no `X-Powered-By`.
- **CORS**: same origin only; no wildcard; credentials only for the site origin.
- **CSRF**: SameSite cookies + Origin check + CSRF token on cookie-authenticated mutations; Payload
  `csrf` allow-list.
- **Input**: Zod on all custom endpoints; Payload field validation; parameterized queries only (no
  string-built SQL).
- **Output**: React escaping; JSON-LD built with a serializer that escapes `</script>`.
- **Rate limits** (initial values, configurable):

| Endpoint | Limit |
|---|---|
| Admin login | 5/min per IP, 20/hour per account |
| Customer login / register / reset | 10/min per IP |
| Promo apply | 10/min per cart, 30/hour per IP |
| Checkout | 5/min per cart, 20/hour per IP |
| Order tracking | 10/min per IP |
| Contact / newsletter | 3/min per IP |
| Analytics events | 60/min per session |
| Everything else | 300/min per IP at the proxy |

- **Secrets**: env vars from a root-only `.env` on the server (or Docker secrets), never in the image
  or repo; separate per environment; rotation procedure documented; secret scanning in CI (gitleaks).
- **Audit log**: actor, action, resource, before/after diff (secrets stripped), request id,
  truncated IP, timestamp; not editable by anyone through the app.
- **Security testing**: dependency scanning, static analysis (CodeQL or Semgrep), secret scanning,
  authz test suite (every permission × endpoint), OWASP ZAP baseline against staging, upload fuzzing,
  session tests, configuration review before launch.

## 7. Privacy and data governance (needs legal confirmation)
- Applicable law to confirm with the client's legal adviser: UAE Federal Decree-Law No. 45 of 2021
  (PDPL) and its executive regulations, plus the free zone regime if the company is registered in a
  free zone (e.g. DIFC/ADGM), and KSA PDPL when selling to Saudi Arabia.
- Data minimization: only data needed for orders, delivery, accounts and consented marketing.
- Consent banner for non-essential cookies (analytics/marketing); Google Consent Mode v2; consent
  records stored.
- Data subject requests: export and deletion from the account page and admin; deletion anonymizes
  personal fields while keeping financial records required by law.
- Third parties receiving data: payment provider, carrier, email provider, analytics/ad platforms
  (consented), hosting — to be listed in the privacy policy.
- Cross-border storage: encrypted backups are kept in Backblaze B2 (EU Central, D-9), outside the
  UAE. The legal adviser must confirm this is allowed under PDPL cross-border transfer rules, or we
  switch to a provider with a UAE region.
- Incident response: detection (alerts), containment, assessment, notification as required by law,
  post-mortem. Contact person to be named by the client.

## 8. Known risks and open items
1. Customer MFA not planned for launch.
2. CSP uses `'unsafe-inline'` for scripts until nonce-based CSP is implemented (planned Phase 9).
3. KVM 1 capacity limits DoS resilience without Cloudflare (D-18).
4. Payment and carrier adapters cannot be threat-modelled in detail until providers are chosen.
5. Legal review of privacy policy, terms and retention periods is outside engineering scope.
