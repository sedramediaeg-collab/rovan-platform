/**
 * Seeds the catalog with the 11 products whose content is approved in the client brief.
 * Idempotent: running it again updates existing records by slug instead of duplicating.
 * Prices, SKUs and most sizes are pending from the client, so variants are created
 * inactive and only where the brief states a size.
 *
 * Run: pnpm seed
 */
import type { Payload } from 'payload'
import { getPayload } from 'payload'
import config from '@payload-config'
import productsData from './products.json' with { type: 'json' }
import { slugify } from '../fields/slug'

type Collection = 'brands' | 'product-lines' | 'categories' | 'products' | 'routines' | 'variants'

async function upsert(
  payload: Payload,
  collection: Collection,
  slug: string,
  data: Record<string, unknown>,
): Promise<{ id: number | string }> {
  const existing = await payload.find({ collection, where: { slug: { equals: slug } }, limit: 1, depth: 0 } as never)
  if (existing.docs[0]) {
    return (await payload.update({ collection, id: existing.docs[0].id, data: { ...data, slug }, locale: 'en' } as never)) as never
  }
  return (await payload.create({ collection, data: { ...data, slug }, locale: 'en' } as never)) as never
}

// Product types and concerns from the brief (section 3, shop filters).
const productTypes = ['Cleansers', 'Serums', 'Creams', 'Boosters (Powders)', 'Masks & Peelings', 'Eye Care', 'Hair']
const concerns = ['Anti-Aging', 'Hydration', 'Oily & Acne-Prone', 'Sensitive', 'Brightening']

// Per-product colours from the brief (section 5). Keyed by pack name.
const colors: Record<string, [string, string, string]> = {
  'Active Vitamin C-25% in Powder': ['#C4874F', '#8A5A2E', '#F8EEE4'],
  'Sebum Equilibrating Powder': ['#C27A88', '#8E4F5B', '#F8ECEE'],
  'Algae Cleansing Emulsion': ['#3E97A3', '#23626B', '#E8F3F4'],
  'Gentle Foam Cleanser': ['#7E92AA', '#4C5D72', '#EDF1F5'],
  'Algae Cleanser For Dry and Sensitive Skin': ['#7C9A78', '#4B6648', '#EDF3EB'],
  'Gold Rejuvenate Serum': ['#B08A48', '#7A5C2E', '#F5EEE2'],
  'Gold Rejuvenate Cream': ['#B08A48', '#7A5C2E', '#F5EEE2'],
  'Regenerating Serum H-2% Hyaluronic Acid and Blue Algae': ['#2E8BC4', '#1D5E86', '#E6F2FA'],
  'Sebum Equilibrating Cream': ['#BF8580', '#87524E', '#F8EDEB'],
  'Intensive Cell Regenerator': ['#8C5A5C', '#5A2628', '#F4EBEB'],
  'Sebum Equilibrating Emulsion': ['#8A86A0', '#55526A', '#EFEEF4'],
}

// Shop-filter classification. Product type follows the product format; concerns follow
// each product's "Facts" and "For" lines in the brief. To be reviewed by the client.
const classification: Record<string, { type: string; concerns: string[] }> = {
  'Gold Rejuvenate Cream': { type: 'Creams', concerns: ['Anti-Aging'] },
  'Gold Rejuvenate Serum': { type: 'Serums', concerns: ['Anti-Aging'] },
  'Active Vitamin C-25% in Powder': { type: 'Boosters (Powders)', concerns: ['Brightening', 'Anti-Aging'] },
  'Regenerating Serum H-2% Hyaluronic Acid and Blue Algae': { type: 'Serums', concerns: ['Hydration'] },
  'Intensive Cell Regenerator': { type: 'Creams', concerns: ['Sensitive'] },
  'Algae Cleanser For Dry and Sensitive Skin': { type: 'Cleansers', concerns: ['Sensitive', 'Hydration'] },
  'Algae Cleansing Emulsion': { type: 'Cleansers', concerns: ['Oily & Acne-Prone'] },
  'Gentle Foam Cleanser': { type: 'Cleansers', concerns: [] },
  'Sebum Equilibrating Emulsion': { type: 'Creams', concerns: ['Oily & Acne-Prone', 'Anti-Aging'] },
  'Sebum Equilibrating Cream': { type: 'Creams', concerns: ['Oily & Acne-Prone'] },
  'Sebum Equilibrating Powder': { type: 'Boosters (Powders)', concerns: ['Oily & Acne-Prone'] },
}

// Approved mixing rules (brief section 7). No other combinations.
const mixes: Record<string, string[]> = {
  'Active Vitamin C-25% in Powder': ['Gold Rejuvenate Cream', 'Sebum Equilibrating Cream', 'Sebum Equilibrating Emulsion'],
  'Sebum Equilibrating Powder': ['Sebum Equilibrating Cream', 'Sebum Equilibrating Emulsion'],
  'Gold Rejuvenate Cream': ['Active Vitamin C-25% in Powder'],
  'Sebum Equilibrating Cream': ['Active Vitamin C-25% in Powder', 'Sebum Equilibrating Powder'],
  'Sebum Equilibrating Emulsion': ['Active Vitamin C-25% in Powder', 'Sebum Equilibrating Powder'],
}

// "Pairs well with", taken from the routines in brief section 7.
const pairs: Record<string, string[]> = {
  'Gold Rejuvenate Cream': ['Gold Rejuvenate Serum', 'Algae Cleanser For Dry and Sensitive Skin'],
  'Gold Rejuvenate Serum': ['Gold Rejuvenate Cream', 'Active Vitamin C-25% in Powder'],
  'Algae Cleansing Emulsion': ['Sebum Equilibrating Emulsion', 'Sebum Equilibrating Cream'],
  'Sebum Equilibrating Emulsion': ['Algae Cleansing Emulsion'],
  'Sebum Equilibrating Cream': ['Algae Cleansing Emulsion'],
  'Sebum Equilibrating Powder': ['Algae Cleansing Emulsion'],
  'Algae Cleanser For Dry and Sensitive Skin': ['Intensive Cell Regenerator'],
  'Intensive Cell Regenerator': ['Algae Cleanser For Dry and Sensitive Skin'],
}

// Sizes stated in the brief. Everything else is pending from the client.
const knownSizes: Record<string, string[]> = {
  'Gold Rejuvenate Cream': ['50 ml'],
  'Active Vitamin C-25% in Powder': ['2 g'],
  'Gold Rejuvenate Serum': ['15 ml'],
}

const routines: { name: string; steps: { stepType: string; products: string[]; note?: string }[] }[] = [
  { name: 'Gold Anti-Aging', steps: [
    { stepType: 'cleanse', products: ['Algae Cleanser For Dry and Sensitive Skin'] },
    { stepType: 'treat', products: ['Gold Rejuvenate Serum'] },
    { stepType: 'cream', products: ['Gold Rejuvenate Cream'] },
    { stepType: 'booster', products: ['Active Vitamin C-25% in Powder'], note: 'Mix with the cream in your palm' },
  ] },
  { name: 'Oily & Combination', steps: [
    { stepType: 'cleanse', products: ['Algae Cleansing Emulsion'] },
    { stepType: 'cream', products: ['Sebum Equilibrating Emulsion', 'Sebum Equilibrating Cream'] },
    { stepType: 'booster', products: ['Sebum Equilibrating Powder', 'Active Vitamin C-25% in Powder'], note: 'Mix one of them with the cream' },
  ] },
  { name: 'Blemish Spot Care', steps: [
    { stepType: 'cleanse', products: ['Algae Cleansing Emulsion'] },
    { stepType: 'treat', products: ['Sebum Equilibrating Powder'], note: 'Directly on blemishes, in the evening' },
    { stepType: 'cream', products: ['Sebum Equilibrating Cream'] },
  ] },
  { name: 'Deep Hydration', steps: [
    { stepType: 'cleanse', products: [], note: 'A cleanser suited to your skin type' },
    { stepType: 'treat', products: ['Regenerating Serum H-2% Hyaluronic Acid and Blue Algae'] },
    { stepType: 'cream', products: [], note: 'An AZ cream suited to your skin type' },
    { stepType: 'booster', products: [], note: 'Morning: sunscreen (SPF)' },
  ] },
  { name: 'Sensitive & Recovery', steps: [
    { stepType: 'cleanse', products: ['Algae Cleanser For Dry and Sensitive Skin'] },
    { stepType: 'treat', products: ['Intensive Cell Regenerator'], note: 'After aesthetic treatments: as your practitioner advises' },
  ] },
  { name: 'Everyday Gentle', steps: [{ stepType: 'cleanse', products: ['Gentle Foam Cleanser'] }] },
]

async function seed() {
  // Never touch production data from a script unless explicitly and deliberately allowed.
  if (process.env.NODE_ENV === 'production' && process.env.SEED_ALLOW_PRODUCTION !== 'yes-i-have-a-backup') {
    console.error('Refusing to seed in production. Set SEED_ALLOW_PRODUCTION=yes-i-have-a-backup after taking a backup.')
    process.exit(1)
  }
  const payload = await getPayload({ config })
  payload.logger.info('Seeding catalog…')

  const brand = await upsert(payload, 'brands', 'laboratory-andre-zagozda', {
    name: 'Laboratory André Zagozda',
    status: 'published',
    origin: 'made in France',
    sortOrder: 1,
  })
  const lines: Record<string, { id: number | string }> = {}
  for (const name of ['AZ', 'AFACEZ']) {
    lines[name] = await upsert(payload, 'product-lines', slugify(name), { name, brand: brand.id })
  }

  const cats: Record<string, { id: number | string }> = {}
  for (const [i, name] of productTypes.entries()) {
    cats[name] = await upsert(payload, 'categories', slugify(name), { name, kind: 'product_type', sortOrder: i })
  }
  for (const [i, name] of concerns.entries()) {
    cats[name] = await upsert(payload, 'categories', slugify(name), { name, kind: 'concern', sortOrder: i })
  }

  const products: Record<string, { id: number | string }> = {}
  for (const p of productsData) {
    const name = p.packName as string
    const c = colors[name]
    const cls = classification[name]
    products[name] = await upsert(payload, 'products', slugify(p.title), {
      packName: name,
      tagline: p.tagline ?? undefined,
      shortDescription: p.shortDescription ?? undefined,
      facts: p.facts.map((text) => ({ text })),
      forWho: p.forWho ?? undefined,
      keyIngredients: p.keyIngredients,
      benefitsTitle: p.benefitsTitle ?? undefined,
      benefits: p.benefits,
      howToUse: { timing: p.howToUse.timing, steps: p.howToUse.steps, note: p.howToUse.note ?? undefined },
      colorTheme: c ? { accent: c[0], deep: c[1], tint: c[2] } : undefined,
      brand: brand.id,
      line: lines[p.line].id,
      productTypes: cls ? [cats[cls.type].id] : [],
      concerns: cls ? cls.concerns.map((x) => cats[x].id) : [],
      // The Gold Rejuvenate Serum URL in the brief is marked "confirm", so it is left out.
      legacyUrls: p.currentUrl && name !== 'Gold Rejuvenate Serum' ? [{ path: p.currentUrl }] : [],
      status: 'published',
      sortOrder: p.n,
    })
  }

  // Second pass: relations between products.
  for (const name of Object.keys(products)) {
    await payload.update({
      collection: 'products',
      id: products[name].id,
      data: {
        mixesWith: (mixes[name] ?? []).map((n) => products[n].id),
        pairsWith: (pairs[name] ?? []).map((n) => products[n].id),
      } as never,
    })
    for (const size of knownSizes[name] ?? []) {
      const found = await payload.find({
        collection: 'variants',
        where: { and: [{ product: { equals: products[name].id } }, { size: { equals: size } }] },
        limit: 1,
      })
      if (!found.docs[0]) {
        await payload.create({ collection: 'variants', data: { product: products[name].id, size, active: false } as never })
      }
    }
  }

  for (const [i, r] of routines.entries()) {
    await upsert(payload, 'routines', slugify(r.name), {
      name: r.name,
      status: 'published',
      sortOrder: i,
      steps: r.steps.map((s) => ({ stepType: s.stepType, note: s.note, products: s.products.map((n) => products[n].id) })),
    })
  }

  payload.logger.info(`Seeded ${Object.keys(products).length} products, ${routines.length} routines.`)
  process.exit(0)
}

await seed()
