import { z } from 'zod'
import { Email, Fils, Id, Locale, RequiredText, Text, UaeMobile } from '../common/schemas'

export const NewsletterSignup = z.strictObject({ email: Email, locale: Locale, consent: z.literal(true) })

export const ContactMessage = z.strictObject({
  name: RequiredText(120),
  email: Email,
  phone: UaeMobile.optional(),
  message: RequiredText(4000),
  /** Honeypot: hidden field that people leave empty. Anything here is treated as spam. */
  website: z.string().max(0).optional(),
})

export const CreateReview = z.strictObject({
  productId: Id,
  rating: z.number().int().min(1).max(5),
  title: Text(120).optional(),
  body: RequiredText(2000),
  locale: Locale,
})

/**
 * First-party analytics events — the catalogue in ANALYTICS.md §2. Each event name has its own
 * payload shape. Session id and device type are added server-side; no names, emails, phones or
 * addresses are ever accepted.
 */
const base = {
  ts: z.number().int().positive(),
  path: z.string().max(512).startsWith('/'),
  locale: Locale,
}
const Utm = z.strictObject({
  source: Text(100).optional(),
  medium: Text(100).optional(),
  campaign: Text(150).optional(),
  term: Text(100).optional(),
  content: Text(100).optional(),
})
const Line = z.strictObject({ productId: Id, variantId: Id, qty: z.number().int().min(1).max(20) })
const MethodCode = z.string().min(2).max(40).regex(/^[a-z0-9_]+$/)

export const AnalyticsEvent = z.discriminatedUnion('name', [
  z.strictObject({ name: z.literal('page_view'), ...base, referrerHost: Text(253).optional(), utm: Utm.optional() }),
  z.strictObject({ name: z.literal('view_item_list'), ...base, listId: Text(80), productIds: z.array(Id).max(48) }),
  z.strictObject({ name: z.literal('view_item'), ...base, productId: Id, variantId: Id.optional() }),
  z.strictObject({ name: z.literal('search'), ...base, searchTerm: Text(80), resultsCount: z.number().int().nonnegative() }),
  z.strictObject({ name: z.literal('add_to_cart'), ...base, items: z.array(Line).min(1).max(20), valueFils: Fils }),
  z.strictObject({ name: z.literal('remove_from_cart'), ...base, items: z.array(Line).min(1).max(20), valueFils: Fils }),
  z.strictObject({ name: z.literal('view_cart'), ...base, valueFils: Fils }),
  z.strictObject({ name: z.literal('begin_checkout'), ...base, valueFils: Fils, items: z.array(Line).max(50), coupon: Text(40).optional() }),
  z.strictObject({ name: z.literal('add_shipping_info'), ...base, shippingTier: MethodCode }),
  z.strictObject({ name: z.literal('add_payment_info'), ...base, paymentType: MethodCode }),
  z.strictObject({ name: z.literal('sign_up'), ...base, method: z.literal('email') }),
  z.strictObject({ name: z.literal('login'), ...base, method: z.literal('email') }),
  z.strictObject({ name: z.literal('newsletter_signup'), ...base, method: z.literal('email') }),
])
export type AnalyticsEvent = z.infer<typeof AnalyticsEvent>
/** `purchase` and `refund` are recorded server-side from orders, never accepted from the browser. */
export const AnalyticsBatch = z.strictObject({ events: z.array(AnalyticsEvent).min(1).max(20) })
