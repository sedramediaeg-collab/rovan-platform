import type { CollectionConfig } from 'payload'
import { superAdminOnly, catalogEditors } from '@/access/roles'
import { slugField } from '@/fields/slug'

export const Ingredients: CollectionConfig = {
  slug: 'ingredients',
  admin: { useAsTitle: 'name', group: 'Catalog' },
  access: { read: () => true, create: catalogEditors, update: catalogEditors, delete: superAdminOnly },
  fields: [
    {
      name: 'name',
      type: 'text',
      required: true,
      admin: { description: 'Write registered names exactly, e.g. SEA PLASMA®, Phlorogine®.' },
    },
    slugField('name'),
    { name: 'isTrademark', type: 'checkbox', defaultValue: false },
    { name: 'description', type: 'textarea', localized: true },
  ],
}
