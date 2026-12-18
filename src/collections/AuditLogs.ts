import type { CollectionConfig } from 'payload'
import { allowRoles } from '@/access/roles'

/**
 * Append-only record of sensitive admin actions. Written only by server hooks
 * (overrideAccess). Nobody can create, edit or delete entries through the API or admin.
 */
export const AuditLogs: CollectionConfig = {
  slug: 'audit-logs',
  labels: { singular: 'Audit log entry', plural: 'Audit log' },
  admin: {
    group: 'Settings',
    useAsTitle: 'summary',
    defaultColumns: ['createdAt', 'actorEmail', 'action', 'resource', 'summary'],
  },
  access: {
    read: allowRoles('store_manager'),
    create: () => false,
    update: () => false,
    delete: () => false,
  },
  timestamps: true,
  fields: [
    { name: 'actor', type: 'relationship', relationTo: 'users', index: true },
    { name: 'actorEmail', type: 'text' },
    {
      name: 'action',
      type: 'select',
      required: true,
      index: true,
      options: ['create', 'update', 'delete', 'login', 'login_failed'].map((v) => ({ label: v, value: v })),
    },
    { name: 'resource', type: 'text', required: true, index: true },
    { name: 'resourceId', type: 'text', index: true },
    { name: 'summary', type: 'text' },
    { name: 'changes', type: 'json', admin: { description: 'Changed fields: before and after. Secrets are never recorded.' } },
    { name: 'requestId', type: 'text', index: true },
    { name: 'ip', type: 'text', admin: { description: 'Truncated (last octet removed) to limit personal data.' } },
  ],
}
