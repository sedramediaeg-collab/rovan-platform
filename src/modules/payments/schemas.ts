import { z } from 'zod'

/** Webhook path parameter: only registered adapter codes reach an adapter. */
export const ProviderCode = z.string().min(2).max(40).regex(/^[a-z0-9_]+$/)

/**
 * What every payment adapter must turn a verified provider event into (PAYMENT_INTEGRATION.md).
 * Raw provider payloads are stored as-is (no card data is ever present with hosted payments);
 * the orders service only sees this normalized shape.
 */
export const NormalizedPaymentEvent = z.strictObject({
  provider: ProviderCode,
  providerEventId: z.string().min(1).max(255),
  providerPaymentId: z.string().min(1).max(255),
  type: z.enum(['authorized', 'captured', 'failed', 'cancelled', 'expired', 'refund_succeeded', 'refund_failed']),
  amountFils: z.number().int().nonnegative(),
  currency: z.literal('AED'),
  occurredAt: z.iso.datetime({ offset: true }),
})
export type NormalizedPaymentEvent = z.infer<typeof NormalizedPaymentEvent>
