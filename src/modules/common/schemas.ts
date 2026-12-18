/**
 * Shared API contracts. These Zod schemas are the single source of truth for request
 * validation and TypeScript types (docs/API_SPECIFICATION.md §4). Every object schema is
 * strict: unknown keys are rejected, which blocks mass assignment.
 */
import { z } from 'zod'
import { parsePhoneNumberFromString } from 'libphonenumber-js/mobile'

export const LOCALES = ['en', 'ar'] as const
export const Locale = z.enum(LOCALES)
export type Locale = z.infer<typeof Locale>

export const CURRENCY = 'AED' as const
/** Money in fils (1 AED = 100 fils). Never a float. */
export const Fils = z.number().int().nonnegative().max(100_000_000_00) // 100M AED sanity cap
export const PositiveFils = Fils.refine((v) => v > 0, 'Amount must be greater than zero')
export const Money = z.strictObject({ amount: Fils, currency: z.literal(CURRENCY), formatted: z.string() })
export type Money = z.infer<typeof Money>

export const Id = z.coerce.number().int().positive()
export const Slug = z.string().min(1).max(120).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Invalid slug')

/** Converts Arabic-Indic (٠-٩) and Extended Arabic-Indic (۰-۹) digits to 0-9. */
export const normalizeDigits = (s: string): string =>
  s.replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660)).replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0))

export const Email = z
  .string()
  .trim()
  .max(254)
  .transform((s) => s.toLowerCase())
  .pipe(z.email())

export const DEFAULT_PHONE_COUNTRY = 'AE' as const

/**
 * Mobile phone number, any country, stored as E.164 (decided 2026-12-18: customers may have
 * foreign numbers). Numbers typed without a country code are read as UAE (+971). Accepts spaces,
 * dashes, a 00 prefix and Arabic-Indic digits. Uses libphonenumber's mobile metadata, so only
 * numbers that are valid mobiles for their country pass.
 */
export const Phone = z
  .string()
  .max(32)
  .transform((s) => normalizeDigits(s).replace(/[\s\-().]/g, '').replace(/^00/, '+'))
  .transform((s, ctx) => {
    const n = parsePhoneNumberFromString(s, DEFAULT_PHONE_COUNTRY)
    if (!n || !n.isValid()) {
      ctx.addIssue({ code: 'custom', message: 'Enter a valid mobile number' })
      return z.NEVER
    }
    return n.number // E.164
  })
export const EMIRATES = ['abu_dhabi', 'dubai', 'sharjah', 'ajman', 'umm_al_quwain', 'ras_al_khaimah', 'fujairah'] as const
export const Emirate = z.enum(EMIRATES)

/** Free text a person types: trimmed, length-limited, no control characters. */
export const Text = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .refine((s) => !/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(s), 'Invalid characters')
export const RequiredText = (max: number) => Text(max).pipe(z.string().min(1, 'Required'))

export const IdempotencyKey = z.uuid()

export const Pagination = z.strictObject({
  page: z.coerce.number().int().min(1).max(1000).default(1),
  limit: z.coerce.number().int().min(1).max(48).default(24),
})

/** Error codes returned to clients. Messages are localized by the server; codes are stable. */
export const ERROR_CODES = [
  'VALIDATION_FAILED',
  'UNAUTHENTICATED',
  'FORBIDDEN',
  'NOT_FOUND',
  'CONFLICT',
  'IDEMPOTENCY_MISMATCH',
  'RATE_LIMITED',
  'OUT_OF_STOCK',
  'QTY_LIMIT',
  'PRICE_CHANGED',
  'PRODUCT_UNAVAILABLE',
  'PROMO_INVALID',
  'PROMO_EXPIRED',
  'PROMO_MINIMUM_NOT_MET',
  'PROMO_NOT_APPLICABLE',
  'DELIVERY_UNAVAILABLE',
  'PAYMENT_METHOD_UNAVAILABLE',
  'PAYMENT_FAILED',
  'INVALID_TRANSITION',
  'REFUND_EXCEEDS_CAPTURED',
  'INTERNAL',
] as const
export const ErrorCode = z.enum(ERROR_CODES)
export type ErrorCode = z.infer<typeof ErrorCode>

export const ErrorResponse = z.strictObject({
  error: z.strictObject({
    code: ErrorCode,
    message: z.string(),
    field: z.string().optional(),
    requestId: z.string(),
  }),
})
export type ErrorResponse = z.infer<typeof ErrorResponse>

/** HTTP status for each error code (API_SPECIFICATION §1). */
export const ERROR_HTTP_STATUS: Record<ErrorCode, number> = {
  VALIDATION_FAILED: 400,
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  IDEMPOTENCY_MISMATCH: 409,
  RATE_LIMITED: 429,
  OUT_OF_STOCK: 422,
  QTY_LIMIT: 422,
  PRICE_CHANGED: 422,
  PRODUCT_UNAVAILABLE: 422,
  PROMO_INVALID: 422,
  PROMO_EXPIRED: 422,
  PROMO_MINIMUM_NOT_MET: 422,
  PROMO_NOT_APPLICABLE: 422,
  DELIVERY_UNAVAILABLE: 422,
  PAYMENT_METHOD_UNAVAILABLE: 422,
  PAYMENT_FAILED: 422,
  INVALID_TRANSITION: 422,
  REFUND_EXCEEDS_CAPTURED: 422,
  INTERNAL: 500,
}
