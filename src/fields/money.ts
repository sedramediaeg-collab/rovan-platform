import type { NumberField } from 'payload'

/**
 * Money is stored as integer fils (1 AED = 100 fils) to avoid rounding errors.
 * The admin shows the raw fils value with a hint; a custom AED input comes later.
 */
export const moneyField = (name: string, label: string, required = false): NumberField => ({
  name,
  label,
  type: 'number',
  required,
  min: 0,
  admin: { description: 'In fils: 100 = 1.00 AED', step: 1 },
  validate: (value: number | null | undefined) =>
    value == null || Number.isInteger(value) ? true : 'Must be a whole number of fils',
})

export const formatAED = (fils: number, locale = 'en-AE'): string =>
  new Intl.NumberFormat(locale, { style: 'currency', currency: 'AED' }).format(fils / 100)
