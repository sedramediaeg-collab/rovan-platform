import type { CollectionConfig } from 'payload'
import { catalogEditors, allowRoles } from '@/access/roles'
import { secureUpload } from '@/hooks/secureUpload'

export const Media: CollectionConfig = {
  slug: 'media',
  admin: { group: 'Content' },
  access: {
    read: () => true,
    create: allowRoles('product_manager', 'store_manager', 'marketing_viewer'),
    update: catalogEditors,
    delete: allowRoles(),
  },
  hooks: { beforeOperation: [secureUpload] },
  upload: {
    mimeTypes: ['image/png', 'image/jpeg', 'image/webp', 'image/avif', 'image/svg+xml', 'video/mp4'],
    imageSizes: [
      { name: 'thumb', width: 400 },
      { name: 'card', width: 800 },
      { name: 'large', width: 1600 },
    ],
    focalPoint: true,
  },
  fields: [
    { name: 'alt', type: 'text', localized: true },
    { name: 'sourceFile', type: 'text', admin: { readOnly: true, description: 'Original file name from the import.' } },
  ],
}
