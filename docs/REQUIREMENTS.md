# ROVAN — Requirements, sitemap and customer journeys

Status: **Phase 1 draft for review.** Nothing here is approved until the agency signs off.
Sources: client brief (Google Doc "Rovan Website — Developer Brief"), rovan.ae, the agency's master
specification and engineering standards (2026-12-18), and decisions made in the project thread.
Every requirement cites its source: **[B]** client brief, **[M]** master specification, **[E]**
engineering standards, **[T]** decision in the project thread. Items marked **OPEN** need confirmation
(see section 6). Nothing below is invented; where the sources are silent the item is listed as OPEN.

## 1. Scope

ROVAN (Rovan Cosmetics) is the official UAE agent for Laboratory André Zagozda (AZ) and its AFACEZ
line, selling premium dermo-cosmetics online. The store is **multi-brand**: AZ now, more brands later
[B]. Market: UAE first (Dubai, Abu Dhabi), Saudi Arabia later [B]. The platform is custom-built and
owned by the client [M].

Out of scope unless confirmed: B2B / clinic trade pricing (the brief names doctors and clinics as an
audience but defines no trade features) — **OPEN D-12**; multi-currency at launch; marketplace
features; subscriptions.

## 2. Functional requirements

Priority: **M** = must for launch, **S** = should, **C** = could / later.

### 2.1 Catalog
| ID | Requirement | Pri | Src |
|---|---|---|---|
| CAT-1 | Brands → product lines → products → variants (size/SKU/price). Brand can be "Available now" or "Coming soon". | M | B |
| CAT-2 | Product content fields exactly as the brief's approved structure: pack name, tagline, short description, facts, "for", key ingredients with "what it does", benefits title + benefits, how to use (timing, steps, note), pairings. | M | B |
| CAT-3 | Pack names exactly as printed on the UAE pack; ® marks preserved (SEA PLASMA®, Phlorogine®). | M | B |
| CAT-4 | Multiple images per product: main (white background), coloured-background card image, key ingredients, what it does, how to use. Imported automatically by file name. | M | B |
| CAT-5 | Per-product colour theme (accent / deep / tint) from the brief palette. | M | B |
| CAT-6 | Shop filters: product type, skin concern, line. | M | B |
| CAT-7 | "Pairs well with" and approved **mixing rules only** (brief section 7). The site never shows an unlisted combination. | M | B |
| CAT-8 | Routines page with ordered steps linked to products (6 routines in the brief). | M | B |
| CAT-9 | Bundles (Gold Ritual, Clear Skin Kit) once prices exist. | S | B |
| CAT-10 | Price, sale (compare-at) price, SKU, stock, featured, best seller, new arrival, visibility (draft / published / archived), SEO per locale. | M | M |
| CAT-11 | Product search (name, ingredient, concern) in both languages. | M | M |
| CAT-12 | Quick view from product cards. | S | B |
| CAT-13 | Reviews: verified-purchase only, moderated, start empty. No fake or imported reviews. | S | M, E |
| CAT-14 | Wishlist for signed-in customers (guest wishlist in local storage, merged on sign-in). | S | M |
| CAT-15 | 301 redirects from every old rovan.ae product URL. | M | B |

### 2.2 Cart and checkout
| ID | Requirement | Pri | Src |
|---|---|---|---|
| CHK-1 | Add / remove / change quantity; cart persists for guests (cookie token) and customers (server). Guest cart merges into account on sign-in. | M | M |
| CHK-2 | Stock validated on add, on cart view and again at checkout and payment confirmation. | M | M, E |
| CHK-3 | Promo codes: percentage, fixed, free shipping; product / category / brand scope; minimum order; dates; usage limits. | M | M |
| CHK-4 | Shipping estimate in cart from emirate/area. | S | M |
| CHK-5 | Guest checkout; registration optional, offered after the order. | M | M |
| CHK-6 | Fields: name, email, mobile number (any country, stored as E.164; +971 is the default when no country code is typed; decided 2026-12-18), emirate, city, area, street/building/apartment, landmark, delivery instructions. | M | M |
| CHK-7 | Delivery method selection with fee and ETA shown before payment. | M | M |
| CHK-8 | Payment methods from the configured provider(s); cash on delivery if enabled — **OPEN D-3**. | M | M, B |
| CHK-9 | All totals (items, discounts, shipping, VAT, grand total) calculated on the server; client values ignored. | M | E |
| CHK-10 | Duplicate-submission protection (idempotency key per checkout attempt). | M | E |
| CHK-11 | Confirmation page + localized email; order tracking link. | M | M |
| CHK-12 | Language switch keeps cart and checkout state. | M | M |

### 2.3 Orders, payments, shipping, inventory
| ID | Requirement | Pri | Src |
|---|---|---|---|
| ORD-1 | Unique human-readable order number (e.g. RVN-100001). | M | M |
| ORD-2 | Order items snapshot name, SKU, size, unit price, tax, discount at purchase time. | M | E |
| ORD-3 | Separate order status, payment status and fulfilment status, each with history (who, when, note). | M | M |
| ORD-4 | Admin: search, filter, view, confirm, cancel, refund (via provider where supported), notes, invoice PDF, CSV/Excel export. | M | M |
| ORD-5 | Customer notifications by email for confirmed, shipped, delivered, cancelled, refunded. SMS/WhatsApp — **OPEN D-14**. | M | M |
| PAY-1 | Provider-independent payment layer; hosted/tokenized payment pages only; signed webhooks; idempotent processing; reconciliation. Provider: **Stripe** (D-2, decided 2026-12-18). | M | M |
| SHP-1 | Manual shipping: zones by emirate/city/area, rates, free-shipping threshold, special fees, methods, manual carrier assignment, tracking number, status, notes, ETA, failed-delivery handling. | M | M |
| SHP-2 | API shipping: modular carrier adapters with capability flags (rates, availability, create shipment, label, tracking, webhooks, cancel, returns). Carrier **OPEN D-4**. | M (architecture) / S (first adapter) | M, T |
| SHP-3 | Admin chooses manual or integrated carrier **per order**. | M | M |
| INV-1 | Stock per variant, reservations at checkout, commit on paid, release on failure/timeout, movement ledger, manual adjustments with reason, low-stock threshold and alerts, out-of-stock state. No overselling under concurrency. | M | M, E |

### 2.4 Customers and accounts
| ID | Requirement | Pri | Src |
|---|---|---|---|
| ACC-1 | Register, verify email, sign in, sign out, reset password; addresses book; order history; tracking; wishlist; marketing consent. | M | M |
| ACC-2 | Order tracking without an account (order number + email or phone). | M | M |
| ACC-3 | Data export and deletion request (privacy). | S | E |
| CRM-1 | Admin: customer profile, contact details, order history, total spend, order count, registration date, search, filters, segments. | M | M |

### 2.5 Admin, CMS, marketing, analytics
| ID | Requirement | Pri | Src |
|---|---|---|---|
| ADM-1 | Separate admin at `/admin`, role-based navigation, configurable roles (Super Admin, Store Manager, Product Manager, Order Manager, Marketing Manager, Analytics Viewer). | M | M |
| ADM-2 | MFA (TOTP) for privileged roles. | M | M |
| ADM-3 | Audit log of sensitive actions, read-only. | M | E |
| CMS-1 | Homepage sections (hero, brands, product sliders, story, ingredient, routines, testimonials, Instagram, newsletter), banners, announcement bar, pages (About, About AZ & SEA PLASMA®, policies, Where to buy), FAQs, footer, contact details, social links, SEO. Draft / publish / preview / versions. | M | B, M |
| MKT-1 | GA4, GTM, Meta Pixel, Google Ads, TikTok Pixel — configurable from admin, consent-gated. | M | B, M |
| MKT-2 | Newsletter sign-up with consent record; export or sync to an email platform — **OPEN D-15**. | M | M |
| MKT-3 | Abandoned cart tracking (consented customers only). | S | M |
| ANL-1 | Business dashboard: revenue (gross, discounts, refunds, VAT, shipping, net), orders, customers, AOV, conversion, pending/completed/cancelled, top products and categories, low stock, trends; date filters; export. Unavailable metrics shown as unavailable. | M | M |
| ANL-2 | Visitor analytics from first-party events: visitors, sessions, page views, top pages/products, funnel rates, sources, campaigns, devices, country. | M | M |
| GEN-1 | Floating WhatsApp button for orders and questions (number **OPEN D-10**). | M | B |
| GEN-2 | "Where to buy" page listing partner pharmacies (BMG, Aster, Life, Al Nahdi, Boots, Burjeel, Blue Moon). | S | B |

### 2.6 Non-functional (summary; detail in the other documents)
Mobile-first; WCAG 2.2 AA; Core Web Vitals targets LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1 (measured);
native-feeling Arabic RTL and English LTR designed and tested separately; OWASP-aligned security;
backups with tested restores; separate dev / staging / production. [M, E]

## 3. Sitemap

URL prefix per locale: `/en` and `/ar` (D-1 decided). Slugs are shared
across locales so switching language keeps the same page.

```
/{locale}
├── /                               Homepage
├── /shop                           Shop all (filters: type, concern, line, price; sort)
│   ├── /shop/{product-type}         e.g. /shop/serums
│   └── /shop/concern/{concern}      e.g. /shop/concern/hydration
├── /brands                          Our brands
│   └── /brands/{brand}              Brand page (AZ): hero, tabs, products, SEA PLASMA®
├── /products/{slug}                 Product details
├── /routines                        Routines
│   └── /routines/{slug}
├── /search?q=                       Search results
├── /cart                            Cart
├── /checkout                        Checkout (single page, 3 sections)
│   └── /checkout/confirmation/{token}
├── /track-order                     Order tracking (no account needed)
├── /account                         Sign in / register
│   ├── /account/orders(/{number})
│   ├── /account/addresses
│   ├── /account/wishlist
│   └── /account/settings            Profile, password, consent, data export/delete
├── /about                           About ROVAN
├── /about-az                        About Laboratory André Zagozda & SEA PLASMA®
├── /where-to-buy                    Partner pharmacies
├── /contact                         Form, WhatsApp, map
├── /faq
├── /shipping-policy
├── /returns-refunds
├── /privacy-policy
├── /terms
└── /journal                         Named in the brief's footer; no content provided — OPEN D-16
/admin                               Admin dashboard and CMS (not indexed)
/sitemap.xml, /robots.txt
```

## 4. Customer journeys (Arabic and English)

Both journeys follow the same steps; the Arabic experience is designed for RTL from the start, not
mirrored afterwards. Differences are called out per step.

### J1 — First-time shopper from a social ad (mobile)
1. **Lands** on a product page from Instagram/TikTok with UTM tags. Locale chosen from the link; if
   none, from browser language with a visible switcher (no auto-redirect loops).
2. **Evaluates**: gallery (swipe; in RTL swipe direction and arrows are mirrored), price, size, key
   ingredients, how to use, pairs well with. Delivery fee and ETA visible near the price.
3. **Adds to cart**: slide-in mini cart with immediate feedback and "Pairs well with" suggestions.
4. **Checks out as guest**: contact → delivery → payment on one page. Phone field shows +971 prefix,
   accepts Arabic-Indic digits and normalizes them. Emirate → city → area pickers. Totals update from
   the server.
5. **Pays** on the provider's hosted/embedded form (or COD if enabled). Order becomes Paid only after
   the server verifies the provider confirmation.
6. **Confirmation** page and email in the shopper's language; offer to create an account with one tap.
7. **Tracks** delivery via link (manual status or carrier tracking).

AR specifics: Arabic font with matching weights; numbers and prices formatted per locale
(`ar`: "د.إ" vs `en`: "AED" — **OPEN D-17** whether Arabic shows Arabic-Indic digits); product
pack names remain in English as printed on the pack with Arabic descriptive text around them.

### J2 — Returning customer reorders
Sign in → account → past order → "Buy again" → cart → saved address → pay → confirmation.

### J3 — Routine-led shopper
Homepage → routines → "Oily & Combination" → see steps and approved mixes → add routine (or bundle)
to cart → checkout.

### J4 — Clinic / doctor (if B2B is confirmed, D-12)
Not designed until confirmed.

### J5 — Admin: product to fulfilled order
Sign in with MFA → create product (EN, then AR) → upload images → add variant SKU/price → set stock →
preview → publish → receive order → confirm → choose manual or carrier shipping → print label or enter
tracking → mark shipped → delivered → (refund if needed through provider) → export report.

## 5. Missing business information

From the brief's own "pending" list and gaps found during discovery:

1. AED prices, sizes and SKUs for every product. **Blocks selling.**
2. Final list of products for sale (11 have approved content; 38 others on the current site have none).
3. Payment provider, COD, BNPL (Tabby / Tamara).
4. Shipping carrier(s), rates per emirate/area, delivery times, free-shipping threshold, COD fee.
5. Privacy Policy, Terms, Shipping & Returns texts (legal review recommended).
6. VAT registration status, TRN, whether prices include VAT, invoice requirements.
7. Domain / DNS access and the current WordPress backup.
8. "Our story" and "How we choose brands" texts; upcoming brand names.
9. Hero campaign photos; logo SVGs and favicon; headline font name and licence.
10. WhatsApp number, official social accounts, map link, opening hours.
11. Arabic content for all products and pages (who translates; tone per brief: simplified MSA or light Gulf dialect).
12. Return window and conditions; who pays return shipping.
13. Email sender domain and transactional email provider.
14. Target RPO/RTO and acceptable downtime.
15. Who the admin users are and which roles they need.

## 6. Decisions requiring client / agency confirmation

| ID | Decision | Options | Recommendation | Blocks |
|---|---|---|---|---|
| D-1 | Languages | — | **Decided 2026-12-18: English + Arabic** (one Arabic, `ar`), both at launch. hreflang `en-AE`, `ar-AE`. Saudi Arabic can be added later as another locale. | — |
| D-2 | Payment provider | — | **Decided 2026-12-18: Stripe** (available in the UAE, AED). Built through the existing `PaymentProvider` adapter in Phase 7, still the last integration. Hosted Stripe Checkout or the Payment Element keeps us in PCI SAQ A scope. COD (D-3) is separate from Stripe. The client should open and verify the Stripe UAE account early, because approval can take time. | Phase 7 |
| D-3 | Cash on delivery | yes / no; fee; limit | Common in UAE; recommend yes with a configurable fee and max order value. | Checkout |
| D-4 | Shipping carrier | Aramex, Quiq, iMile, Emirates Post, other | Start manual; add the contracted carrier's adapter. | Phase 7 |
| D-5 | Visual direction | — | **Decided 2026-12-18: the client file** — Rovan palette (maroon, gold, cream, navy, aqua, per-product colours), heavy Grotesk headlines + IBM Plex Sans, rhode-style layout. Behance only for editorial composition. Headline font name and licence still pending from the client. | — |
| D-6 | VAT | — | **Decided 2026-12-18: prices are entered and shown excluding VAT; VAT is added on top at checkout.** The client's VAT registration is in progress, so VAT stays switched off until the TRN arrives; rate and TRN are settings, not code. Invoices show net, VAT and total once enabled. | Invoices |
| D-7 | Hosting | — | **Decided 2026-12-18:** all development and staging run on the current Hostinger VPS KVM 1. The KVM 2 upgrade happens **after development is fully finished**, as part of Phase 10, before production goes live. The Phase 9 load test confirms whether it is needed. See DEPLOYMENT.md §3. | — |
| D-8 | Media storage | VPS disk vs S3-compatible (Cloudflare R2) | R2: off-server, cheap, CDN-friendly, survives a server loss. | Phase 4 |
| D-9 | Off-site backup location | — | **Decided 2026-12-18 (left to us by Sedra): Backblaze B2**, EU Central region, with Object Lock, client-side encryption, plus Hostinger VPS snapshots as a second layer. Reasons in BACKUP_RECOVERY.md §2.1. The B2 account should be owned by the client or Sedra, not the developer. | — |
| D-10 | WhatsApp number | — | Needed for floating button. | Phase 5 |
| D-11 | Catalog at launch | 11 approved only / more | 11 only until content for others is approved. | Phase 4 |
| D-12 | B2B / clinics | none / trade accounts | Not in launch scope unless confirmed. | — |
| D-13 | Admin MFA | required for all admin roles vs privileged only | Required for all admins (low cost, high value). | Phase 6 |
| D-14 | SMS / WhatsApp notifications | none / provider | Email only at launch. | — |
| D-15 | Email marketing platform | Klaviyo, Mailchimp, none | Export + webhook first; integrate later. | Phase 8 |
| D-16 | Journal / blog | yes / no | Brief footer mentions it; no content. Defer. | — |
| D-17 | Arabic numerals | Western (123) / Arabic-Indic (١٢٣) | Western digits are standard on UAE e-commerce. | Phase 3 |
| D-18 | Cloudflare in front of the VPS | yes / no | Yes: CDN, DDoS protection, WAF basics, hides origin IP. Needs DNS access. | Phase 10 |
