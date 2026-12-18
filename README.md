# ROVAN platform

E-commerce website, admin dashboard and CMS for Rovan Cosmetics (rovan.ae).
Stack: Next.js 16, Payload CMS 3, PostgreSQL. Architecture and requirements: see [`docs/`](docs/README.md).

## Local setup

```bash
pnpm install
cp .env.example .env          # set DATABASE_URL and PAYLOAD_SECRET
pnpm payload migrate          # create tables
pnpm seed                     # load the 11 approved products from the client brief
pnpm dev                      # http://localhost:3000/en  ·  admin at /admin
```

The first visit to `/admin` asks you to create the first Super Admin.

## Languages

| Code | Language | Direction | Falls back to |
|---|---|---|---|
| `en` | English (default) | LTR | — |
| `ar-AE` | Emirati Arabic | RTL | `en` |
| `ar-SA` | Saudi Arabic | RTL | `ar-AE`, then `en` |

Only English names are required. Arabic translations can be added gradually; missing
fields fall back automatically.

## Data rules from the brief

- Product content is seeded exactly as approved (brief section 6). Do not edit `src/seed/products.json` by hand; change products in the admin.
- Mixing combinations (`mixesWith`) are limited to the approved list in brief section 7.
- Money is stored in fils (100 = 1 AED).
- Variants can only be activated for sale once they have a SKU and a price.
- Prices, SKUs, most sizes, shipping, payment and policies are pending from the client.

## Roles

Super Admin, Store Manager, Order Manager, Product Manager, Marketing / Analytics Viewer.
Only a Super Admin can create admin users or change roles. Enforced on the server.

## Status

- [x] Catalog: brands, product lines, categories, ingredients, products, variants, routines
- [x] Three-locale content model with RTL
- [ ] Design system and storefront pages
- [ ] Inventory, cart, checkout, orders
- [ ] Payment adapters (provider pending from the client)
- [ ] CMS pages, analytics, promotions
