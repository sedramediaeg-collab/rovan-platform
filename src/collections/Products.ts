import { requiredInDefaultLocale } from '@/fields/requiredInDefaultLocale'
import type { CollectionConfig } from 'payload'
import { superAdminOnly, catalogEditors, publishedOrAdmin } from '@/access/roles'
import { slugField } from '@/fields/slug'
import { seoField } from '@/fields/seo'

const hex = (value: string | null | undefined) =>
  !value || /^#[0-9a-fA-F]{6}$/.test(value) ? true : 'Use a 6-digit hex colour, e.g. #572828'

const notSelf = (value: unknown, { id }: { id?: string | number }) => {
  const ids = Array.isArray(value) ? value.map((v) => (typeof v === 'object' && v ? (v as { id: unknown }).id : v)) : []
  return id != null && ids.includes(id) ? 'A product cannot be paired with itself' : true
}

/**
 * Product content follows the approved structure in the client brief (section 6):
 * pack name, tagline, facts, who it is for, key ingredients, benefits, how to use,
 * and pairings. Prices, sizes and SKUs live on variants.
 */
export const Products: CollectionConfig = {
  slug: 'products',
  admin: {
    useAsTitle: 'packName',
    group: 'Catalog',
    defaultColumns: ['packName', 'line', 'status', 'featured', 'updatedAt'],
    listSearchableFields: ['packName', 'slug'],
  },
  access: { read: publishedOrAdmin, create: catalogEditors, update: catalogEditors, delete: superAdminOnly },
  versions: { maxPerDoc: 25 },
  fields: [
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Content',
          fields: [
            {
              name: 'packName',
              type: 'text',
              localized: true,
              validate: requiredInDefaultLocale,
              admin: { description: 'Exactly as printed on the UAE pack.' },
            },
            { name: 'tagline', type: 'text', localized: true },
            { name: 'shortDescription', type: 'textarea', localized: true },
            {
              name: 'facts',
              type: 'array',
              labels: { singular: 'Fact', plural: 'Facts' },
              admin: { description: 'Short chips, e.g. "All skin types", "50 ml / 1.7 fl oz".' },
              fields: [{ name: 'text', type: 'text', localized: true }],
            },
            { name: 'forWho', label: 'For', type: 'textarea', localized: true },
            {
              name: 'keyIngredients',
              type: 'array',
              fields: [
                { name: 'name', type: 'text', localized: true },
                { name: 'ingredients', type: 'relationship', relationTo: 'ingredients', hasMany: true },
                { name: 'whatItDoes', type: 'textarea', localized: true },
              ],
            },
            { name: 'benefitsTitle', type: 'text', localized: true },
            {
              name: 'benefits',
              type: 'array',
              fields: [
                { name: 'title', type: 'text', localized: true },
                { name: 'text', type: 'textarea', localized: true },
              ],
            },
            {
              name: 'howToUse',
              type: 'group',
              fields: [
                { name: 'timing', type: 'text', localized: true, admin: { description: 'e.g. "Morning and evening"' } },
                {
                  name: 'steps',
                  type: 'array',
                  fields: [
                    { name: 'title', type: 'text', localized: true },
                    { name: 'text', type: 'textarea', localized: true },
                  ],
                },
                {
                  name: 'note',
                  type: 'group',
                  fields: [
                    { name: 'label', type: 'text', localized: true, admin: { description: 'e.g. "Collagen boost"' } },
                    { name: 'text', type: 'textarea', localized: true },
                  ],
                },
              ],
            },
          ],
        },
        {
          label: 'Media',
          fields: [
            { name: 'mainImage', type: 'upload', relationTo: 'media' },
            { name: 'cardImage', type: 'upload', relationTo: 'media', admin: { description: 'Coloured-background image for cards and sliders.' } },
            { name: 'gallery', type: 'upload', relationTo: 'media', hasMany: true },
            {
              name: 'colorTheme',
              type: 'group',
              admin: { description: 'Per-product colours from the brand palette.' },
              fields: [
                { type: 'row', fields: [
                  { name: 'accent', type: 'text', validate: hex },
                  { name: 'deep', type: 'text', validate: hex },
                  { name: 'tint', type: 'text', validate: hex },
                ] },
              ],
            },
          ],
        },
        {
          label: 'Pairings',
          fields: [
            {
              name: 'pairsWith',
              type: 'relationship',
              relationTo: 'products',
              hasMany: true,
              validate: notSelf,
              admin: { description: 'Shown as "Pairs well with" on the product page.' },
            },
            {
              name: 'mixesWith',
              type: 'relationship',
              relationTo: 'products',
              hasMany: true,
              validate: notSelf,
              admin: {
                description:
                  'Approved mixing combinations only (brief section 7). The site never shows a mix that is not listed here.',
              },
            },
          ],
        },
        {
          label: 'Migration',
          fields: [
            {
              name: 'legacyUrls',
              type: 'array',
              admin: { description: 'Old rovan.ae URLs that should 301-redirect to this product.' },
              fields: [{ name: 'path', type: 'text', required: true }],
            },
          ],
        },
      ],
    },
    slugField('packName'),
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'draft',
      options: [
        { label: 'Draft', value: 'draft' },
        { label: 'Published', value: 'published' },
        { label: 'Archived', value: 'archived' },
      ],
      admin: { position: 'sidebar' },
    },
    { name: 'brand', type: 'relationship', relationTo: 'brands', required: true, admin: { position: 'sidebar' } },
    { name: 'line', type: 'relationship', relationTo: 'product-lines', required: true, admin: { position: 'sidebar' } },
    {
      name: 'productTypes',
      type: 'relationship',
      relationTo: 'categories',
      hasMany: true,
      filterOptions: { kind: { equals: 'product_type' } },
      admin: { position: 'sidebar' },
    },
    {
      name: 'concerns',
      type: 'relationship',
      relationTo: 'categories',
      hasMany: true,
      filterOptions: { kind: { equals: 'concern' } },
      admin: { position: 'sidebar' },
    },
    { name: 'featured', type: 'checkbox', defaultValue: false, admin: { position: 'sidebar' } },
    { name: 'bestSeller', type: 'checkbox', defaultValue: false, admin: { position: 'sidebar' } },
    { name: 'newArrival', type: 'checkbox', defaultValue: false, admin: { position: 'sidebar' } },
    { name: 'sortOrder', type: 'number', defaultValue: 0, admin: { position: 'sidebar' } },
    {
      name: 'variants',
      type: 'join',
      collection: 'variants',
      on: 'product',
      admin: { description: 'Sizes, SKUs and prices.' },
    },
    seoField,
  ],
}
