import type { CollectionConfig } from 'payload'
import { catalogEditors } from '@/access/roles'
import { slugField } from '@/fields/slug'

/** A brand's product line, e.g. AZ and AFACEZ under Laboratory André Zagozda. */
export const ProductLines: CollectionConfig = {
  slug: 'product-lines',
  labels: { singular: 'Product line', plural: 'Product lines' },
  admin: { useAsTitle: 'name', group: 'Catalog', defaultColumns: ['name', 'brand'] },
  access: { read: () => true, create: catalogEditors, update: catalogEditors, delete: catalogEditors },
  fields: [
    { name: 'name', type: 'text', required: true },
    slugField('name'),
    { name: 'brand', type: 'relationship', relationTo: 'brands', required: true },
    { name: 'description', type: 'textarea', localized: true },
  ],
}
