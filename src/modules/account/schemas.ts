import { z } from 'zod'
import { Email, Locale, RequiredText, UaeMobile } from '../common/schemas'
import { OrderNumber } from '../checkout/schemas'

/** Customer password policy (SECURITY.md §1): ≥ 10 chars; breached-password check runs in the service. */
export const CustomerPassword = z.string().min(10, 'At least 10 characters').max(128)
/** Admin password policy: ≥ 12 chars. */
export const AdminPassword = z.string().min(12, 'At least 12 characters').max(128)

export const Register = z.strictObject({
  email: Email,
  password: CustomerPassword,
  firstName: RequiredText(60),
  lastName: RequiredText(60),
  phone: UaeMobile.optional(),
  locale: Locale,
  marketingOptIn: z.boolean().default(false),
})

/** Login checks only presence; policy is enforced at registration and reset, not at login. */
export const Login = z.strictObject({ email: Email, password: z.string().min(1).max(128) })

const OneTimeToken = z.string().regex(/^[A-Za-z0-9_-]{43}$/)
export const VerifyEmail = z.strictObject({ token: OneTimeToken })
export const ForgotPassword = z.strictObject({ email: Email })
export const ResetPassword = z.strictObject({ token: OneTimeToken, password: CustomerPassword })

/** PATCH /account/me — email changes go through re-verification, not this endpoint. */
export const UpdateProfile = z
  .strictObject({
    firstName: RequiredText(60),
    lastName: RequiredText(60),
    phone: UaeMobile.nullable(),
    locale: Locale,
    marketingOptIn: z.boolean(),
  })
  .partial()

export const DeleteAccount = z.strictObject({ password: z.string().min(1).max(128), confirm: z.literal(true) })

/** POST /api/store/orders/track — public, rate-limited, generic not-found. */
export const TrackOrder = z.strictObject({
  orderNumber: OrderNumber,
  emailOrPhone: z.union([Email, UaeMobile]),
})
