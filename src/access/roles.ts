import type { Access, FieldAccess, PayloadRequest } from 'payload'

export const ROLES = [
  'super_admin',
  'store_manager',
  'order_manager',
  'product_manager',
  'marketing_viewer',
] as const
export type Role = (typeof ROLES)[number]

export const roleOptions: { label: string; value: Role }[] = [
  { label: 'Super Admin', value: 'super_admin' },
  { label: 'Store Manager', value: 'store_manager' },
  { label: 'Order Manager', value: 'order_manager' },
  { label: 'Product Manager', value: 'product_manager' },
  { label: 'Marketing / Analytics Viewer', value: 'marketing_viewer' },
]

type UserWithRoles = { collection?: string; roles?: Role[] | null }

export const getRoles = (req: PayloadRequest): Role[] => {
  const user = req.user as UserWithRoles | null
  if (!user || user.collection !== 'users') return []
  return user.roles ?? []
}

export const hasRole = (req: PayloadRequest, ...allowed: Role[]): boolean => {
  const roles = getRoles(req)
  return roles.includes('super_admin') || roles.some((r) => allowed.includes(r))
}

/** Any signed-in admin user (not a storefront customer). */
export const isAdmin: Access = ({ req }) => getRoles(req).length > 0

export const allowRoles =
  (...allowed: Role[]): Access =>
  ({ req }) =>
    hasRole(req, ...allowed)

export const allowRolesField =
  (...allowed: Role[]): FieldAccess =>
  ({ req }) =>
    hasRole(req, ...allowed)

/** Public read for published documents; admins see drafts and archived ones too. */
export const publishedOrAdmin: Access = ({ req }) => {
  if (getRoles(req).length > 0) return true
  return { status: { equals: 'published' } }
}

/** Catalog editors: product managers and store managers. */
export const catalogEditors = allowRoles('product_manager', 'store_manager')

/** Hard deletes: Super Admin only. Everyone else archives (status) instead. */
export const superAdminOnly = allowRoles()
