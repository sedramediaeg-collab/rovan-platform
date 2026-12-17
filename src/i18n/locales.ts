/**
 * Site locales. English is the default. Saudi Arabic falls back to Emirati
 * Arabic, which falls back to English, so a missing translation never shows
 * an empty field on the storefront.
 */
export const locales = ['en', 'ar-AE', 'ar-SA'] as const
export type Locale = (typeof locales)[number]
export const defaultLocale: Locale = 'en'

export const localeMeta: Record<Locale, { label: string; dir: 'ltr' | 'rtl'; htmlLang: string }> = {
  en: { label: 'English', dir: 'ltr', htmlLang: 'en' },
  'ar-AE': { label: 'العربية (الإمارات)', dir: 'rtl', htmlLang: 'ar-AE' },
  'ar-SA': { label: 'العربية (السعودية)', dir: 'rtl', htmlLang: 'ar-SA' },
}

export const isLocale = (value: string): value is Locale =>
  (locales as readonly string[]).includes(value)
