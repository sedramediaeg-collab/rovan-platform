import { z } from 'zod'
import { Id, PositiveFils, RequiredText, Text } from '../common/schemas'
import { ORDER_STATUSES } from './stateMachine'

/** POST /api/admin/orders/{id}/transition */
export const TransitionOrder = z.strictObject({ to: z.enum(ORDER_STATUSES), note: Text(1000).optional() })

/** POST /api/admin/orders/{id}/cancel */
export const CancelOrder = z.strictObject({ reason: RequiredText(500), refund: z.boolean().default(true), restock: z.boolean().default(true) })

/** POST /api/admin/orders/{id}/refunds — Idempotency-Key header required. */
export const CreateRefund = z.strictObject({
  amount: PositiveFils,
  reason: RequiredText(500),
  items: z.array(z.strictObject({ orderItemId: Id, qty: z.number().int().min(1).max(100) })).max(100).optional(),
  restock: z.boolean().default(false),
})

/** POST /api/admin/orders/{id}/notes */
export const CreateOrderNote = z.strictObject({ body: RequiredText(4000) })
