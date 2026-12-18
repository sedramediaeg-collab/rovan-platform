import { requiredInDefaultLocale } from '@/fields/requiredInDefaultLocale'
import type { CollectionConfig } from 'payload'
import { superAdminOnly, catalogEditors } from '@/access/roles'
import { slugField } from '@/fields/slug'

/** Shop filters: product type (Cleansers, Serums, ...) and skin concern (Anti-Aging, Hydration, ...). */
export const Categories: CollectionConfig = {
  slug: 'categories',
  admin: { useAsTitle: 'name', group: 'Catalog', defaultColumns: ['name', 'kind', 'sortOrder'] },
  access: { read: () => true, create: catalogEditors, update: catalogEditors, delete: superAdminOnly },
  fields: [
    { name: 'name', type: 'text', localized: true, validate: requiredInDefaultLocale },
    slugField('name'),
    {
      name: 'kind',
      type: 'select',
      required: true,
      options: [
        { label: 'Product type', value: 'product_type' },
        { label: 'Skin concern', value: 'concern' },
      ],
      admin: { position: 'sidebar' },
    },
    { name: 'sortOrder', type: 'number', defaultValue: 0, admin: { position: 'sidebar' } },
    { name: 'parent', type: 'relationship', relationTo: 'categories' },
    { name: 'image', type: 'upload', relationTo: 'media' },
  ],
}
