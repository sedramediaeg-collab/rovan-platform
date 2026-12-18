# Phase 3: UX/UI and design system plan

Status: **plan for review (2026-12-18).** No design work is merged until this plan is agreed.

## 1. Goal
Agree the look and the main flows in English and Arabic **before** Phase 4/5 build the real pages.
Everything follows the client file (D-5): Rovan palette, heavy Grotesk headlines, IBM Plex Sans,
rhode-style layout. Behance is used only for editorial composition.

## 2. Inputs

**Available now** (Drive, Marketing@sedramedia.com):
- Developer brief (palette, fonts, content and rules for the 11 approved products).
- Product images for the 11 approved products: main packshot plus Key Ingredients, What It Does and
  How to Use panels.
- Layout references: rhode website link, rhode holiday-shop scroll video, homepage layout image
  ("Our Brands / How We Choose") and a rough Rovan homepage reference video.

**Missing (needed from the client):**
| # | Item | Needed for | If late |
|---|---|---|---|
| I-1 | Exact name and licence of the heavy Grotesk headline font | Type scale, all pages | We design with a free stand-in and swap later. The stand-in is named in the review so nobody mistakes it for the final font. |
| I-2 | Logo files (SVG, light and dark versions, Arabic lock-up if one exists) | Header, footer, emails, favicon | Text placeholder. |
| I-3 | Lifestyle / hero photography (or approval to use packshots only) | Home hero, brand pages | Packshot-led layouts with brand colour blocks. |
| I-4 | Arabic copy for the 11 products and the main UI | Real Arabic page reviews | Arabic layouts reviewed with placeholder copy, clearly marked. |
| I-5 | Arabic headline font preference | Arabic type scale | We propose 2–3 options (§4) for the client to pick. |

## 3. Approach (recommended)
Design **in code**, inside the real app, instead of drawing every screen in Figma first:
- Tokens and components are built once in Next.js and become the production storefront, so nothing
  is designed twice and Arabic/RTL behaviour is real, not simulated.
- Each review gets screenshots (EN + AR, mobile + desktop) in the PR and a link to a private
  `/design` gallery on staging.
- Figma is used only where it helps the discussion (e.g. a moodboard or a quick alternative). If
  the client needs Figma files for their own team, that is extra work and should be agreed.

## 4. Deliverables and order
Reviews happen after each step, so a wrong direction is caught early.

| Step | Deliverable | Review |
|---|---|---|
| 3.1 | **Design tokens**: colours (palette + per-product accent/deep/tint), type scale EN and AR, spacing, radii, shadows, motion, breakpoints. Contrast checked for every text/background pair. | Token sheet page EN + AR |
| 3.2 | **Typography pairing for Arabic**: IBM Plex Sans Arabic for body (same family as the Latin body font). Headline options for the heavy Arabic weight to be shown side by side. | Client picks one |
| 3.3 | **Core components**: header + navigation, language switch, buttons, inputs, selects, price, badges, product card, routine card, mini cart drawer, toast, footer, WhatsApp button. All with logical CSS properties so RTL is native. Keyboard and screen-reader behaviour included. | Component gallery |
| 3.4 | **Key pages** with the seeded 11 products: home, shop listing with filters, product page, cart drawer, checkout (one page), order confirmation, account (orders, addresses), admin dashboard home. | Screenshots + staging link |
| 3.5 | **Checks**: axe accessibility scan, colour contrast, Lighthouse (mobile) on each page; results recorded in TESTING.md. | In the PR |

## 5. Early findings from the palette (WCAG 2.2 AA contrast)
| Pair | Ratio | Use |
|---|---|---|
| Maroon `#572828` on cream `#F5EEE2` | 10.47 | Text, buttons: OK |
| Navy `#14234F` on cream | 13.17 | Text: OK |
| Gold `#975F22` on cream | 4.58 | Normal text passes AA (4.5) by a small margin; fine for prices and labels, avoid thin weights |
| Aqua `#2E8BC4` on cream | 3.25 | **Fails for normal text.** Use aqua only for large text, icons and decoration, or a darker aqua shade for links and small text |
| White on aqua | 3.75 | Large text only |

## 6. Out of scope for Phase 3
Final Arabic copywriting, photography, logo design, Figma deliverables for the client's team, and
admin screens beyond the dashboard home (the admin uses Payload's interface, themed with the tokens).

## 7. Estimate
2–3 weeks elapsed after this plan is agreed, mostly driven by review rounds and inputs I-1 to I-5.
