import { notFound } from 'next/navigation'
import type { ReactNode } from 'react'
import { isLocale, localeMeta, locales } from '@/i18n/locales'

export const generateStaticParams = () => locales.map((locale) => ({ locale }))

export default async function LocaleLayout({
  children,
  params,
}: {
  children: ReactNode
  params: Promise<{ locale: string }>
}) {
  const { locale } = await params
  if (!isLocale(locale)) notFound()
  const meta = localeMeta[locale]
  return (
    <html lang={meta.htmlLang} dir={meta.dir}>
      <body>{children}</body>
    </html>
  )
}
