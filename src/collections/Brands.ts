import type { CollectionConfig } from 'payload'
import { superAdminOnly, catalogEditors, publishedOrAdmin } from '@/access/roles'
import { slugField } from '@/fields/slug'
import { seoField } from '@/fields/seo'

/** Rovan is multi-brand: Laboratory André Zagozda first, more brands later. */
export const Brands: CollectionConfig = {
  slug: 'brands',
  admin: { useAsTitle: 'name', group: 'Catalog', defaultColumns: ['name', 'status', 'sortOrder'] },
  access: { read: publishedOrAdmin, create: catalogEditors, update: catalogEditors, delete: superAdminOnly },
  fields: [
    { name: 'name', type: 'text', required: true },
    slugField('name'),
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'published',
      options: [
        { label: 'Available now', value: 'published' },
        { label: 'Coming soon', value: 'coming_soon' },
        { label: 'Hidden', value: 'hidden' },
      ],
      admin: { position: 'sidebar' },
    },
    { name: 'sortOrder', type: 'number', defaultValue: 0, admin: { position: 'sidebar' } },
    { name: 'logo', type: 'upload', relationTo: 'media' },
    { name: 'origin', type: 'text', localized: true, admin: { description: 'e.g. "made in France"' } },
    { name: 'intro', type: 'textarea', localized: true },
    { name: 'heroImage', type: 'upload', relationTo: 'media' },
    seoField,
  ],
}
