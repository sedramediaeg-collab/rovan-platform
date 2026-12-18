# Engineering, security, database and UX standards

Source: the agency's "Master engineering, security, database & UX instructions" (2026-12-18), full version. Condensed faithfully; wording kept where it sets a rule.
These are mandatory. Priorities, in order: security, data integrity, user experience, reliability,
performance, scalability, maintainability, business continuity, conversion, ease of operation.

## 1. Think before you code
Before a major module, define: business purpose, dependencies, user journey, failure scenarios,
security risks, database changes, API contracts, validation rules, acceptance criteria, and tests.
Write a short implementation plan for complex features. Ask when missing information affects
architecture, security, payments, customer data or operations; for minor gaps use safe
configurable defaults and document them. Choose the simplest architecture that meets the need.

## 2. Database architecture and data integrity
- Relational schema with clear entities, primary and foreign keys, unique and NOT NULL constraints,
  suitable types, consistent naming, appropriate indexes, deletion and archival policies.
- No unnecessary personal data. Maintain an ERD (`docs/ERD.md`).
- Models: users, customer profiles, admin users, roles, products, variants, categories, product
  images, inventory, inventory movements, carts, cart items, orders, order items, payments, refunds,
  shipping addresses, delivery methods, discount codes, promotions, reviews, wishlists, CMS pages,
  homepage sections, analytics events, notifications, audit logs, system settings. Only as needed.
- Integrity: DB transactions for critical operations; no duplicate orders or payments; no overselling;
  consistent totals; all money calculated on the server; order items keep historical price and
  product details; payment and refund history preserved; integer minor units, never floats;
  timestamps in UTC; safe under concurrency.
- Migrations: every structural change is a version-controlled migration, reviewed, with rollback or
  recovery considered and backups taken where appropriate. Never delete or overwrite production data
  during development or testing.
- Performance: no N+1 queries, pagination, optimised expensive queries, indexes from real query
  patterns, select only needed columns, caching only where appropriate, slow-query monitoring, and a
  growth strategy for analytics data.

## 3. Security (non-negotiable)
Follow OWASP guidance. Frontend validation is never sufficient.
- Authentication: modern password hashing, secure reset, email verification where required, secure
  sessions with expiry and invalidation on logout, brute-force protection, login rate limiting,
  secure recovery, optional MFA for administrators. No plain-text passwords; hashes never exposed.
- Authorization: RBAC on every protected endpoint; least privilege; server-side ownership checks.
  Prevent unauthorized admin access, access to other customers' orders or personal data,
  unauthorized product or order changes, privilege escalation and IDOR.
- API security: protect against SQL injection, XSS, CSRF, broken access control, IDOR, SSRF, mass
  assignment, parameter tampering, request replay, brute force, denial-of-service abuse and malicious
  file uploads. Use strict server-side validation, sanitization where appropriate, output encoding,
  secure headers, rate limiting, request size limits, API authentication, secure CORS, CSRF
  protection and safe error handling. Never expose stack traces, DB errors, internal paths or
  implementation details to users.
- Secrets: never hard-coded, committed, exposed to the frontend or logged. Environment variables or a
  secrets manager; separate dev, staging and production credentials; rotate compromised credentials
  immediately. `.env.example` holds names and safe placeholders only.
- File uploads: validate type, actual content, size, image dimensions and extension. Do not trust
  filenames or browser MIME types. Randomized storage names. No executable uploads. Access-controlled
  storage. Protect upload endpoints against abuse.
- Headers and transport: HTTPS in production, HSTS, Content Security Policy, secure HttpOnly cookies
  with an appropriate SameSite policy, X-Content-Type-Options, frame protection, no mixed content.
- Audit log for sensitive admin activity: actor, action, resource, timestamp, before/after where
  appropriate, request/correlation id. Never log passwords, payment credentials, card numbers or
  unnecessary personal data. Not editable by ordinary administrators.
- Security testing during development and before deployment: dependency scanning, static analysis,
  authentication, authorization, API, file upload, session, input validation tests and configuration
  review. Never claim the system is completely secure; document risks, mitigations and open issues.

## 4. Payment and financial security
High-risk module. Use the provider's official SDK and documentation; never invent API behaviour.
Process payments server-side; never trust frontend amounts; calculate prices, discounts, shipping and
tax on the backend; verify provider confirmation and webhook signatures; prevent duplicate processing
with idempotency; handle delayed, failed and cancelled payments; refund safely; keep full transaction
history; reconcile orders with payments; never mark an order paid without verified confirmation.
Clear order and payment state machine; no paid order without a payment record. Never store raw card
numbers or CVV. Provider must be swappable without rewriting checkout. Sandbox for testing. Document
PCI DSS responsibilities and use a hosted or tokenized flow.

## 5. User experience
Few steps to purchase, obvious navigation, clear labels, familiar patterns, no unnecessary popups or
forced registration, simple forms, helpful errors, immediate feedback, simple checkout, clear primary
actions, consistent layouts, readable type, clear product information.
- Mobile-first: responsive layouts, touch-friendly controls, easy browsing, filters and quantity
  controls, smooth checkout, correct keyboard behaviour, optimized images. Test real screen sizes.
- Accessibility: WCAG 2.2 AA — contrast, keyboard navigation, visible focus, accessible forms and
  errors, labels, alt text, semantic HTML, screen-reader-friendly components; never colour alone.
- Conversion: clear pricing, quality imagery, clear benefits and ingredients, transparent delivery
  fees, clear returns, visible support, trust indicators, relevant recommendations, simple cart, clear
  checkout progress and confirmation. No misleading urgency, fake stock counts, fake reviews or dark
  patterns.

## 6. Admin dashboard usability
Clear navigation, consistent layout, search, filters, pagination, bulk actions, confirmation before
destructive actions, helpful empty states, loading indicators, clear errors, success notifications,
responsive tables, exports, role-based navigation. Non-developers manage products, images, prices,
inventory, homepage sections, banners, pages, categories, FAQs, promotions and SEO. Validate before
publishing, provide previews, prevent loss of unpublished edits.

## 7. Performance and scalability
- Frontend: optimized modern-format images, lazy loading, minimal JavaScript, no layout shift,
  optimized fonts, code splitting, no unnecessary re-renders, cached static assets, optimized
  third-party scripts.
- Backend: optimized queries, appropriate caching, pagination, no blocking work (background jobs),
  sensible timeouts, safe concurrency, resource monitoring.
- Modular monolith; no tight coupling between frontend, payments, analytics and database. Document the
  conditions that would justify splitting services later.
- Core Web Vitals targets: LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1. Measure in realistic environments;
  never claim them without measurement.

## 8. Reliability, backups and disaster recovery
Automated encrypted database backups with retention and secure storage, recovery procedures, tested
restores, deployment rollback, error monitoring, health checks, DB health and uptime monitoring.
Define RPO and RTO with the business. A backup is not reliable until a restore has been tested. No risky
production operation without a recovery plan.

## 9. Logging, monitoring and error handling
Track application errors, API failures, payment failures, failed jobs, DB performance, slow requests,
authentication failures and critical admin actions. Structured logs with correlation ids. Never expose
internal errors to customers; give clear messages and safe retries. Alerts for critical failures.

## 10. Testing and QA
Every feature ships with tests.
- Unit: business logic, prices, discounts, tax, inventory rules, validation, permissions.
- Integration: DB operations, APIs, auth, payments, webhooks, uploads, emails.
- E2E customer journey: browse, search, product page, add to cart, update quantity, checkout, pay,
  confirmation, tracking, delivery updates. Admin journey: login, create product, update inventory,
  receive order, change status, refund, update homepage, review analytics, export reports.
- Edge cases: empty cart, invalid coupon, out of stock, concurrent purchase of the last item, payment
  timeout, duplicate webhook, duplicate checkout submission, network interruption, expired session,
  unauthorized access, invalid uploads, failed email delivery.
A feature is never complete just because the happy path works.

## 11. SEO, privacy and data governance
- SEO: semantic structure, correct headings, unique metadata, canonical URLs, XML sitemap, robots.txt,
  structured data incl. Product and Breadcrumb schema, clean URLs, redirects, alt text; no duplicate
  content or indexed internal pages.
- Privacy: collect only what is needed, clear disclosures, consent management for non-essential
  cookies and tracking, applicable UAE (and other market) data-protection law. Define retention,
  deletion, export, access control, consent records, third-party sharing and incident response. A
  privacy policy alone is not compliance; list items that need the business's legal adviser.

## 12. Code quality and maintainability
Consistent standards and naming, small focused modules, separation of concerns, reusable components,
strong typing, explicit interfaces, centralized error handling, input validation, no duplication, no
magic values, no unused dependencies, no abandoned experiments, no giant files, no unnecessary
abstractions. Automated formatting and linting, meaningful commits, docs updated with architecture.
Before adding a package: verify legitimacy, maintenance, security history and necessity; prefer
official, well-maintained libraries.

## 13. Environments and deployment
Separate development, staging and production. No production customer data locally unless authorized
and protected. Never test payments with real customer transactions. Before production: automated
tests, security checks, environment configuration, migrations, payment webhooks, backups, domain and
HTTPS, monitoring and rollback all verified. Controlled deployments; no unreviewed production changes.

## 14. AI development workflow
Understand the architecture and inspect related files before editing; never overwrite working code
blindly; targeted changes over rewrites; review generated code; run tests and check regressions;
explain decisions, document assumptions, flag security-sensitive changes; never claim something works
without verification. With multiple agents: clear responsibilities, shared interfaces, no conflicting
edits, integration tests, review of all output, one source of truth. Never give AI agents production
secrets or unrestricted production access.

## 15. Definition of done
Requirements understood; design consistent; backend logic works; DB operations correct; security
controls implemented; permissions verified; error states handled; tests pass; mobile checked where
relevant; documentation updated. Each major feature report lists: what was implemented, files and
modules affected, DB changes, APIs added or changed, security considerations, tests performed, test
results, known limitations, remaining risks. Never report tests that were not run; never hide failures.

## 16. Final instruction
Build the most reliable, secure, usable, maintainable and commercially effective solution, not the most
code. Be proactive, find weaknesses early, challenge bad decisions, explain trade-offs, and never
sacrifice security, data integrity or reliability for speed or appearance.
