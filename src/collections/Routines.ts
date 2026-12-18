import { requiredInDefaultLocale } from '@/fields/requiredInDefaultLocale'
import type { CollectionConfig } from 'payload'
import { superAdminOnly, catalogEditors, publishedOrAdmin } from '@/access/roles'
import { slugField } from '@/fields/slug'

/** Skincare routines from the brief (section 7): ordered steps that link to products. */
export const Routines: CollectionConfig = {
  slug: 'routines',
  admin: { useAsTitle: 'name', group: 'Catalog', defaultColumns: ['name', 'status', 'sortOrder'] },
  access: { read: publishedOrAdmin, create: catalogEditors, update: catalogEditors, delete: superAdminOnly },
  fields: [
    { name: 'name', type: 'text', localized: true, validate: requiredInDefaultLocale },
    slugField('name'),
    { name: 'intro', type: 'textarea', localized: true },
    {
      name: 'status',
      type: 'select',
      defaultValue: 'published',
      options: [
        { label: 'Draft', value: 'draft' },
        { label: 'Published', value: 'published' },
      ],
      admin: { position: 'sidebar' },
    },
    { name: 'sortOrder', type: 'number', defaultValue: 0, admin: { position: 'sidebar' } },
    {
      name: 'steps',
      type: 'array',
      fields: [
        {
          name: 'stepType',
          type: 'select',
          required: true,
          options: [
            { label: 'Cleanse', value: 'cleanse' },
            { label: 'Serum / treatment', value: 'treat' },
            { label: 'Cream', value: 'cream' },
            { label: 'Booster', value: 'booster' },
          ],
        },
        { name: 'products', type: 'relationship', relationTo: 'products', hasMany: true },
        { name: 'note', type: 'text', localized: true },
      ],
    },
  ],
}
