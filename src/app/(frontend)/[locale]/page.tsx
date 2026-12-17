import config from '@payload-config'
import { getPayload } from 'payload'
import { notFound } from 'next/navigation'
import { isLocale } from '@/i18n/locales'

/**
 * Temporary catalog check page. The real homepage is built after the design system
 * is approved; this page only proves that localized catalog data reaches the storefront.
 */
export default async function Home({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  if (!isLocale(locale)) notFound()
  const payload = await getPayload({ config })
  const { docs } = await payload.find({
    collection: 'products',
    locale,
    where: { status: { equals: 'published' } },
    sort: 'sortOrder',
    depth: 1,
    limit: 50,
  })
  return (
    <main style={{ padding: 40, fontFamily: 'system-ui' }}>
      <h1>ROVAN — catalog check ({locale})</h1>
      <ul>
        {docs.map((p) => (
          <li key={p.id}>
            <strong>{p.packName}</strong> — {p.tagline}
          </li>
        ))}
      </ul>
    </main>
  )
}
