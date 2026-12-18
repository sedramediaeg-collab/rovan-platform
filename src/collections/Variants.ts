import type { CollectionConfig } from 'payload'
import { superAdminOnly, catalogEditors } from '@/access/roles'
import { moneyField } from '@/fields/money'

/** A sellable size of a product (e.g. Gold Rejuvenate Serum 30 ml and 15 ml). */
export const Variants: CollectionConfig = {
  slug: 'variants',
  admin: {
    useAsTitle: 'title',
    group: 'Catalog',
    defaultColumns: ['title', 'sku', 'price', 'active'],
  },
  access: { read: () => true, create: catalogEditors, update: catalogEditors, delete: superAdminOnly },
  hooks: {
    beforeChange: [
      async ({ data, req }) => {
        if (data.product && data.size) {
          const id = typeof data.product === 'object' ? data.product.id : data.product
          const product = await req.payload.findByID({ collection: 'products', id, depth: 0, locale: 'en', req })
          data.title = `${product.packName} — ${data.size}`
        }
        return data
      },
    ],
  },
  fields: [
    { name: 'title', type: 'text', admin: { readOnly: true, hidden: true } },
    { name: 'product', type: 'relationship', relationTo: 'products', required: true, index: true },
    { name: 'size', type: 'text', required: true, admin: { description: 'e.g. "50 ml", "2 g". Pending from client.' } },
    {
      name: 'sku',
      type: 'text',
      unique: true,
      index: true,
      admin: { description: 'Pending from client. Required before the variant can be sold.' },
    },
    { name: 'barcode', type: 'text' },
    { type: 'row', fields: [moneyField('price', 'Price (fils)'), moneyField('compareAtPrice', 'Compare-at price (fils)')] },
    { name: 'weightGrams', type: 'number', min: 0 },
    { name: 'isDefault', type: 'checkbox', defaultValue: false },
    {
      name: 'active',
      type: 'checkbox',
      defaultValue: false,
      admin: { position: 'sidebar', description: 'Only active variants with a SKU and price can be added to cart.' },
      validate: (value: boolean | null | undefined, { siblingData }: { siblingData: { sku?: string; price?: number } }) =>
        !value || (siblingData.sku && siblingData.price != null) ? true : 'Add a SKU and price before activating',
    },
  ],
}
