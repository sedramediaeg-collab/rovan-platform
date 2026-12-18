import { z } from 'zod'
import { Emirate, Id, Text } from '../common/schemas'

/** Max units of one variant per cart (DATABASE.md cart_items CHECK; configurable in settings). */
export const MAX_QTY_PER_LINE = 20

export const AddCartItem = z.strictObject({
  variantId: Id,
  qty: z.number().int().min(1).max(MAX_QTY_PER_LINE),
})
/** PATCH /cart/items/{variantId}; 0 removes the line. */
export const UpdateCartItem = z.strictObject({ qty: z.number().int().min(0).max(MAX_QTY_PER_LINE) })

export const ApplyPromo = z.strictObject({
  code: z
    .string()
    .trim()
    .min(2)
    .max(40)
    .regex(/^[A-Za-z0-9_-]+$/, 'Invalid code')
    .transform((s) => s.toUpperCase()),
})

export const ShippingEstimate = z.strictObject({
  emirate: Emirate,
  city: Text(80).optional(),
  area: Text(80).optional(),
})

/** Opaque cart cookie value: 128-bit random token, base64url. */
export const CartToken = z.string().regex(/^[A-Za-z0-9_-]{22}$/)
