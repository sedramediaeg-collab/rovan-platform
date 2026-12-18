import { describe, expect, it } from 'vitest'
import { ADMIN_ROLES, can, PERMISSIONS, permissionsFor, SUPER_ADMIN_ONLY } from '@/access/permissions'

describe('permission matrix', () => {
  it('gives Super Admin everything', () => {
    expect(permissionsFor(['super_admin']).size).toBe(PERMISSIONS.length)
  })
  it('keeps Super-Admin-only permissions away from every other role', () => {
    for (const role of ADMIN_ROLES.filter((r) => r !== 'super_admin')) {
      for (const p of SUPER_ADMIN_ONLY) expect(can([role], p)).toBe(false)
    }
  })
  it('grants nothing to unknown roles or no roles', () => {
    expect(permissionsFor(['customer']).size).toBe(0)
    expect(permissionsFor([]).size).toBe(0)
  })
  it('matches SECURITY.md §4 for sensitive permissions', () => {
    expect(can(['analytics_viewer'], 'orders.read')).toBe(false)
    expect(can(['analytics_viewer'], 'customers.read')).toBe(false)
    expect(can(['marketing_manager'], 'customers.read')).toBe(false)
    expect(can(['product_manager'], 'orders.read')).toBe(false)
    expect(can(['order_manager'], 'catalog.write')).toBe(false)
    expect(can(['store_manager'], 'audit.read')).toBe(true)
    expect(can(['store_manager'], 'settings.payments')).toBe(false)
  })
  it('keeps order-manager refunds off unless enabled', () => {
    expect(can(['order_manager'], 'payments.refund')).toBe(false)
    expect(can(['order_manager'], 'payments.refund', { orderManagerCanRefund: true })).toBe(true)
  })
  it('combines multiple roles', () => {
    expect(can(['product_manager', 'marketing_manager'], 'promotions.manage')).toBe(true)
  })
})
