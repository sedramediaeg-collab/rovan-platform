/**
 * Frozen admin permission matrix (SECURITY.md §4). Roles are fixed in code, not stored in tables
 * (ADR-13): the six roles come from the client spec, and a code-defined matrix is reviewed in PRs
 * and covered by tests. Super Admin has every permission.
 *
 * Phase 4/6 replace the role helpers in roles.ts with `can(user, permission)` checks built on this.
 */

export const ADMIN_ROLES = ['super_admin', 'store_manager', 'product_manager', 'order_manager', 'marketing_manager', 'analytics_viewer'] as const
export type AdminRole = (typeof ADMIN_ROLES)[number]

export const PERMISSIONS = [
  'catalog.read',
  'catalog.write',
  'catalog.delete',
  'media.upload',
  'inventory.read',
  'inventory.adjust',
  'orders.read',
  'orders.update_status',
  'orders.note',
  'orders.cancel',
  'payments.refund',
  'shipping.manage',
  'shipping.configure',
  'customers.read',
  'customers.export',
  'customers.delete_requests',
  'promotions.manage',
  'content.manage',
  'marketing.tags',
  'newsletter.export',
  'analytics.read',
  'reports.export',
  'settings.store',
  'settings.tax',
  'settings.payments',
  'users.manage',
  'roles.manage',
  'audit.read',
] as const
export type Permission = (typeof PERMISSIONS)[number]

/** Permissions only Super Admin holds. */
export const SUPER_ADMIN_ONLY: readonly Permission[] = ['catalog.delete', 'settings.payments', 'users.manage', 'roles.manage']

const MATRIX: Record<Exclude<AdminRole, 'super_admin'>, readonly Permission[]> = {
  store_manager: [
    'catalog.read', 'catalog.write', 'media.upload', 'inventory.read', 'inventory.adjust',
    'orders.read', 'orders.update_status', 'orders.note', 'orders.cancel', 'payments.refund',
    'shipping.manage', 'shipping.configure', 'customers.read', 'customers.export', 'customers.delete_requests',
    'promotions.manage', 'content.manage', 'marketing.tags', 'newsletter.export',
    'analytics.read', 'reports.export', 'settings.store', 'settings.tax', 'audit.read',
  ],
  product_manager: ['catalog.read', 'catalog.write', 'media.upload', 'inventory.read', 'inventory.adjust'],
  order_manager: [
    'catalog.read', 'inventory.read', 'orders.read', 'orders.update_status', 'orders.note', 'orders.cancel',
    'shipping.manage', 'customers.read', 'reports.export',
    // payments.refund: off by default; Super Admin can enable it per store (setting `orderManagerCanRefund`).
  ],
  marketing_manager: [
    'catalog.read', 'media.upload', 'promotions.manage', 'content.manage', 'marketing.tags',
    'newsletter.export', 'analytics.read', 'reports.export',
  ],
  // Aggregated figures only: no orders.read and no customer PII.
  analytics_viewer: ['catalog.read', 'inventory.read', 'analytics.read', 'reports.export'],
}

export type PermissionOptions = { orderManagerCanRefund?: boolean }

export function permissionsFor(roles: readonly string[], opts: PermissionOptions = {}): Set<Permission> {
  const out = new Set<Permission>()
  for (const role of roles) {
    if (role === 'super_admin') return new Set(PERMISSIONS)
    const granted = MATRIX[role as keyof typeof MATRIX]
    if (!granted) continue // unknown role grants nothing
    granted.forEach((p) => out.add(p))
    if (role === 'order_manager' && opts.orderManagerCanRefund) out.add('payments.refund')
  }
  return out
}

export function can(roles: readonly string[], permission: Permission, opts?: PermissionOptions): boolean {
  return permissionsFor(roles, opts).has(permission)
}
