import type { CollectionConfig } from 'payload'
import { allowRoles, allowRolesField, hasRole, roleOptions } from '@/access/roles'

/** Admin dashboard users. Storefront customers live in a separate collection. */
export const Users: CollectionConfig = {
  slug: 'users',
  labels: { singular: 'Admin user', plural: 'Admin users' },
  admin: { useAsTitle: 'email', group: 'Settings', defaultColumns: ['name', 'email', 'roles'] },
  auth: {
    tokenExpiration: 60 * 60 * 8,
    maxLoginAttempts: 5,
    lockTime: 15 * 60 * 1000,
    cookies: { sameSite: 'Strict', secure: process.env.NODE_ENV === 'production' },
  },
  access: {
    admin: ({ req }) => Boolean((req.user as { roles?: string[] } | null)?.roles?.length),
    read: ({ req }) => (hasRole(req) ? true : req.user ? { id: { equals: req.user.id } } : false),
    create: allowRoles(),
    update: ({ req }) => (hasRole(req) ? true : req.user ? { id: { equals: req.user.id } } : false),
    delete: allowRoles(),
  },
  fields: [
    { name: 'name', type: 'text', required: true },
    {
      name: 'roles',
      type: 'select',
      hasMany: true,
      required: true,
      defaultValue: ['marketing_viewer'],
      options: roleOptions,
      saveToJWT: true,
      access: { update: allowRolesField() },
      admin: { position: 'sidebar', description: 'Only a Super Admin can change roles.' },
    },
  ],
}
