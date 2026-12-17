import type { TextFieldSingleValidation } from 'payload'

/**
 * Required in English only. Arabic translations can be filled in later; until then
 * the storefront falls back (ar-SA → ar-AE → en).
 */
export const requiredInDefaultLocale: TextFieldSingleValidation = (value, { req }) => {
  const locale = req.locale ?? 'en'
  if (locale !== 'en') return true
  return typeof value === 'string' && value.trim().length > 0 ? true : 'This field is required in English.'
}
