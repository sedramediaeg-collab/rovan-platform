import { z } from 'zod'
import { Id, Text } from '../common/schemas'

/** Reasons an admin can use; `sale` and `return` movements are written only by the order services. */
export const ADJUSTMENT_REASONS = ['receipt', 'adjustment', 'damage', 'correction'] as const
export const MOVEMENT_REASONS = ['receipt', 'sale', 'return', 'adjustment', 'damage', 'correction'] as const

/** POST /api/admin/inventory/adjust */
export const AdjustInventory = z
  .strictObject({
    variantId: Id,
    delta: z.number().int().min(-100_000).max(100_000),
    reason: z.enum(ADJUSTMENT_REASONS),
    note: Text(500).optional(),
  })
  .refine((v) => v.delta !== 0, { message: 'Delta cannot be zero', path: ['delta'] })
  .refine((v) => v.reason !== 'receipt' || v.delta > 0, { message: 'A receipt must add stock', path: ['delta'] })
  .refine((v) => v.reason !== 'damage' || v.delta < 0, { message: 'Damage must remove stock', path: ['delta'] })
  .refine((v) => (v.reason !== 'correction' && v.reason !== 'adjustment') || !!v.note, { message: 'A note is required', path: ['note'] })
