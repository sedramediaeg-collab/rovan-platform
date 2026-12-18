import { describe, expect, it } from 'vitest'
import { Email, ERROR_CODES, ERROR_HTTP_STATUS, normalizeDigits, Phone } from '@/modules/common/schemas'
import { ListProductsQuery, SearchQuery } from '@/modules/catalog/schemas'
import { AddCartItem, ApplyPromo, UpdateCartItem } from '@/modules/cart/schemas'
import { CheckoutRequest, CheckoutResponse, OrderNumber } from '@/modules/checkout/schemas'
import { Register, TrackOrder, UpdateProfile } from '@/modules/account/schemas'
import { AnalyticsBatch, ContactMessage } from '@/modules/engagement/schemas'
import { AdjustInventory } from '@/modules/inventory/schemas'
import { CreateRefund } from '@/modules/orders/schemas'
import { CreateShipment } from '@/modules/shipping/schemas'

const address = {
  fullName: 'Test Customer',
  phone: '050 123 4567',
  emirate: 'dubai',
  city: 'Dubai',
  area: 'Al Barsha',
  street: 'Street 1',
  building: 'Building 2',
}
const checkout = {
  email: 'Test@Example.com',
  locale: 'ar',
  address,
  deliveryMethod: 'standard',
  paymentMethod: 'card',
  acceptTerms: true,
  expectedTotal: 12500,
}

describe('common', () => {
  it('reads numbers without a country code as UAE and returns E.164', () => {
    for (const input of ['+971501234567', '00971501234567', '0501234567', '501234567', '050-123 4567', '٠٥٠١٢٣٤٥٦٧', '۰۵۰۱۲۳۴۵۶۷']) {
      expect(Phone.parse(input)).toBe('+971501234567')
    }
  })
  it('accepts foreign mobiles with a country code', () => {
    expect(Phone.parse('+966 50 123 4567')).toBe('+966501234567') // Saudi Arabia
    expect(Phone.parse('0020 100 123 4567')).toBe('+201001234567') // Egypt
    expect(Phone.parse('+44 7400 123456')).toBe('+447400123456') // UK
  })
  it('rejects landlines, too-short and malformed numbers', () => {
    for (const input of ['042345678', '+97142345678', '05012345', '+9665', 'abc', '']) {
      expect(Phone.safeParse(input).success).toBe(false)
    }
  })
  it('converts Arabic-Indic digits', () => {
    expect(normalizeDigits('١٢٣ ۴۵۶')).toBe('123 456')
  })
  it('lower-cases and trims email', () => {
    expect(Email.parse('  Hello@Rovan.AE ')).toBe('hello@rovan.ae')
  })
  it('maps every error code to an HTTP status', () => {
    for (const c of ERROR_CODES) expect(ERROR_HTTP_STATUS[c]).toBeGreaterThanOrEqual(400)
  })
})

describe('catalog', () => {
  it('applies defaults and coerces query strings', () => {
    expect(ListProductsQuery.parse({ page: '2', minPrice: '1000' })).toMatchObject({ page: 2, limit: 24, sort: 'featured', minPrice: 1000 })
  })
  it('caps page size and rejects inverted price ranges and unknown filters', () => {
    expect(ListProductsQuery.safeParse({ limit: '500' }).success).toBe(false)
    expect(ListProductsQuery.safeParse({ minPrice: '5000', maxPrice: '100' }).success).toBe(false)
    expect(ListProductsQuery.safeParse({ admin: 'true' }).success).toBe(false)
  })
  it('bounds search length', () => {
    expect(SearchQuery.safeParse({ q: 'a' }).success).toBe(false)
    expect(SearchQuery.safeParse({ q: 'x'.repeat(81) }).success).toBe(false)
  })
})

describe('cart', () => {
  it('accepts quantities 1–20 and rejects others', () => {
    expect(AddCartItem.safeParse({ variantId: 1, qty: 20 }).success).toBe(true)
    expect(AddCartItem.safeParse({ variantId: 1, qty: 0 }).success).toBe(false)
    expect(AddCartItem.safeParse({ variantId: 1, qty: 21 }).success).toBe(false)
    expect(AddCartItem.safeParse({ variantId: 1, qty: 1.5 }).success).toBe(false)
    expect(UpdateCartItem.parse({ qty: 0 })).toEqual({ qty: 0 })
  })
  it('never accepts a client price', () => {
    expect(AddCartItem.safeParse({ variantId: 1, qty: 1, price: 1 }).success).toBe(false)
  })
  it('upper-cases promo codes and rejects odd characters', () => {
    expect(ApplyPromo.parse({ code: 'welcome10' })).toEqual({ code: 'WELCOME10' })
    expect(ApplyPromo.safeParse({ code: "x' OR 1=1" }).success).toBe(false)
  })
})

describe('checkout', () => {
  it('accepts a valid checkout and normalizes contact data', () => {
    const r = CheckoutRequest.parse(checkout)
    expect(r.email).toBe('test@example.com')
    expect(r.address.phone).toBe('+971501234567')
    expect(r.marketingOptIn).toBe(false)
  })
  it('requires accepted terms, a known emirate and integer fils', () => {
    expect(CheckoutRequest.safeParse({ ...checkout, acceptTerms: false }).success).toBe(false)
    expect(CheckoutRequest.safeParse({ ...checkout, address: { ...address, emirate: 'riyadh' } }).success).toBe(false)
    expect(CheckoutRequest.safeParse({ ...checkout, expectedTotal: 125.5 }).success).toBe(false)
  })
  it('rejects extra keys such as a status or total override', () => {
    expect(CheckoutRequest.safeParse({ ...checkout, status: 'paid' }).success).toBe(false)
    expect(CheckoutRequest.safeParse({ ...checkout, address: { ...address, isDefault: true } }).success).toBe(false)
  })
  it('rejects control characters in free text', () => {
    expect(CheckoutRequest.safeParse({ ...checkout, address: { ...address, street: 'a\u0000b' } }).success).toBe(false)
  })
  it('only allows https payment redirects', () => {
    const base = { orderNumber: 'RVN-100001', confirmationToken: 'a'.repeat(43) }
    expect(CheckoutResponse.safeParse({ ...base, payment: { type: 'redirect', url: 'https://pay.example/x' } }).success).toBe(true)
    expect(CheckoutResponse.safeParse({ ...base, payment: { type: 'redirect', url: 'http://pay.example/x' } }).success).toBe(false)
    expect(CheckoutResponse.safeParse({ ...base, payment: { type: 'redirect', url: 'javascript:alert(1)' } }).success).toBe(false)
  })
  it('normalizes order numbers', () => {
    expect(OrderNumber.parse(' rvn-100001 ')).toBe('RVN-100001')
    expect(OrderNumber.safeParse('100001').success).toBe(false)
  })
})

describe('account', () => {
  it('enforces the customer password length', () => {
    const base = { email: 'a@b.ae', firstName: 'A', lastName: 'B', locale: 'en' }
    expect(Register.safeParse({ ...base, password: 'short' }).success).toBe(false)
    expect(Register.safeParse({ ...base, password: 'long-enough-1' }).success).toBe(true)
  })
  it('does not let a profile update change email or roles', () => {
    expect(UpdateProfile.safeParse({ email: 'x@y.ae' }).success).toBe(false)
    expect(UpdateProfile.safeParse({ roles: ['super_admin'] }).success).toBe(false)
    expect(UpdateProfile.safeParse({ firstName: 'Sara' }).success).toBe(true)
  })
  it('tracks by email or phone', () => {
    expect(TrackOrder.parse({ orderNumber: 'RVN-100001', emailOrPhone: '0501234567' }).emailOrPhone).toBe('+971501234567')
    expect(TrackOrder.parse({ orderNumber: 'RVN-100001', emailOrPhone: 'A@B.ae' }).emailOrPhone).toBe('a@b.ae')
  })
})

describe('engagement', () => {
  it('treats a filled honeypot as invalid', () => {
    const m = { name: 'A', email: 'a@b.ae', message: 'Hi' }
    expect(ContactMessage.safeParse(m).success).toBe(true)
    expect(ContactMessage.safeParse({ ...m, website: 'spam' }).success).toBe(false)
  })
  it('validates analytics events by name and refuses purchase and personal data', () => {
    const ok = { name: 'view_item', ts: 1, path: '/en/products/x', locale: 'en', productId: 3 }
    expect(AnalyticsBatch.safeParse({ events: [ok] }).success).toBe(true)
    expect(AnalyticsBatch.safeParse({ events: [{ ...ok, name: 'purchase' }] }).success).toBe(false)
    expect(AnalyticsBatch.safeParse({ events: [{ ...ok, email: 'a@b.ae' }] }).success).toBe(false)
    expect(AnalyticsBatch.safeParse({ events: Array(21).fill(ok) }).success).toBe(false)
  })
})

describe('admin actions', () => {
  it('validates inventory adjustment rules', () => {
    expect(AdjustInventory.safeParse({ variantId: 1, delta: 10, reason: 'receipt' }).success).toBe(true)
    expect(AdjustInventory.safeParse({ variantId: 1, delta: -1, reason: 'receipt' }).success).toBe(false)
    expect(AdjustInventory.safeParse({ variantId: 1, delta: 2, reason: 'damage' }).success).toBe(false)
    expect(AdjustInventory.safeParse({ variantId: 1, delta: 0, reason: 'adjustment', note: 'x' }).success).toBe(false)
    expect(AdjustInventory.safeParse({ variantId: 1, delta: -3, reason: 'correction' }).success).toBe(false)
    expect(AdjustInventory.safeParse({ variantId: 1, delta: 5, reason: 'sale' }).success).toBe(false)
  })
  it('requires a positive integer refund amount', () => {
    expect(CreateRefund.safeParse({ amount: 0, reason: 'x' }).success).toBe(false)
    expect(CreateRefund.safeParse({ amount: 1000, reason: 'Damaged' }).success).toBe(true)
  })
  it('distinguishes manual and carrier shipments', () => {
    const items = [{ orderItemId: 1, qty: 1 }]
    expect(CreateShipment.safeParse({ mode: 'manual', providerId: 1, items, trackingNumber: 'AB123' }).success).toBe(true)
    expect(CreateShipment.safeParse({ mode: 'carrier', providerId: 1, items, trackingNumber: 'AB123' }).success).toBe(false)
    expect(CreateShipment.safeParse({ mode: 'manual', providerId: 1, items: [] }).success).toBe(false)
  })
})
