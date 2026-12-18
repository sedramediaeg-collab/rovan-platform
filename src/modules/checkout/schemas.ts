import { z } from 'zod'
import { Email, Emirate, Fils, IdempotencyKey, Locale, RequiredText, Text, UaeMobile } from '../common/schemas'

/** Method codes come from configuration (delivery methods, enabled payment adapters), not from code. */
const MethodCode = z.string().min(2).max(40).regex(/^[a-z0-9_]+$/)

export const Address = z.strictObject({
  fullName: RequiredText(120),
  phone: UaeMobile,
  emirate: Emirate,
  city: RequiredText(80),
  area: RequiredText(80),
  street: RequiredText(160),
  building: RequiredText(120),
  apartment: Text(40).optional(),
  landmark: Text(160).optional(),
  instructions: Text(500).optional(),
})
export type Address = z.infer<typeof Address>

/** POST /api/store/checkout — body. The Idempotency-Key header is validated separately. */
export const CheckoutRequest = z.strictObject({
  email: Email,
  locale: Locale,
  address: Address,
  deliveryMethod: MethodCode,
  paymentMethod: MethodCode,
  marketingOptIn: z.boolean().default(false),
  acceptTerms: z.literal(true, 'You must accept the terms'),
  /** Totals the shopper saw; if the server total differs the request fails with PRICE_CHANGED. */
  expectedTotal: Fils,
})
export type CheckoutRequest = z.infer<typeof CheckoutRequest>

export const CheckoutHeaders = z.object({ 'idempotency-key': IdempotencyKey })

/** Random single-order token used by the confirmation page; 256-bit, base64url. */
export const ConfirmationToken = z.string().regex(/^[A-Za-z0-9_-]{43}$/)

export const PaymentInstruction = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('redirect'), url: z.url({ protocol: /^https$/ }) }),
  z.strictObject({ type: z.literal('embedded'), clientToken: z.string().min(1) }),
  z.strictObject({ type: z.literal('none') }), // cash on delivery
])

export const ORDER_NUMBER_RE = /^RVN-\d{6,}$/
export const OrderNumber = z.string().trim().toUpperCase().regex(ORDER_NUMBER_RE, 'Invalid order number')

export const CheckoutResponse = z.strictObject({
  orderNumber: OrderNumber,
  confirmationToken: ConfirmationToken,
  payment: PaymentInstruction,
})
export type CheckoutResponse = z.infer<typeof CheckoutResponse>
