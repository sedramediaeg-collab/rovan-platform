import config from '@payload-config'
import { Alexandria, Archivo, IBM_Plex_Sans, IBM_Plex_Sans_Arabic, Readex_Pro } from 'next/font/google'
import { notFound } from 'next/navigation'
import { getPayload } from 'payload'
import type { CSSProperties } from 'react'
import { isLocale, localeMeta } from '@/i18n/locales'
import '@/styles/tokens.css'
import s from './design.module.css'

/**
 * Phase 3 design preview (step 3.1 tokens + first product card). Not a production page:
 * hidden in production unless DESIGN_PREVIEW=1 is set for staging.
 */
export const dynamic = 'force-dynamic'

// "Archivo" is a free STAND-IN for the client's heavy Grotesk headline font (input I-1).
const display = Archivo({ subsets: ['latin'], weight: ['800', '900'], variable: '--font-display' })
const body = IBM_Plex_Sans({ subsets: ['latin'], weight: ['400', '600', '700'], variable: '--font-body' })
const bodyAr = IBM_Plex_Sans_Arabic({ subsets: ['arabic'], weight: ['400', '600', '700'], variable: '--font-body-ar' })
const alexandria = Alexandria({ subsets: ['arabic'], weight: ['800'], variable: '--font-ar-opt1' })
const readex = Readex_Pro({ subsets: ['arabic'], weight: ['700'], variable: '--font-ar-opt2' })

const palette = [
  { name: 'Maroon', hex: '#572828', fg: '#F5EEE2' },
  { name: 'Gold', hex: '#975F22', fg: '#FFFFFF' },
  { name: 'Cream', hex: '#F5EEE2', fg: '#572828' },
  { name: 'Navy', hex: '#14234F', fg: '#F5EEE2' },
  { name: 'Aqua', hex: '#2E8BC4', fg: '#FFFFFF' },
  { name: 'Aqua (text)', hex: '#1D5E86', fg: '#FFFFFF' },
]

const lum = (hex: string) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4))
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
}
const contrast = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}

const t = {
  en: {
    note: 'Design preview, step 3.1 — headline font is a stand-in, hero copy is a placeholder, prices are pending from the client.',
    eyebrow: 'Official UAE agent · Laboratory André Zagozda',
    hero: 'Clinical skincare, carefully chosen.',
    lead: 'Placeholder copy. The final headline and introduction come from the client.',
    palette: 'Colour palette',
    onCream: 'Text on cream',
    background: 'Main background',
    largeOnly: 'large text / icons only',
    type: 'Typography',
    display: 'Headline (stand-in)',
    bodyLabel: 'Body · IBM Plex Sans',
    sample: 'Gentle, effective care for every skin type.',
    arOptions: 'Arabic headline options (client to choose)',
    buttons: 'Buttons and links',
    add: 'Add to bag',
    shop: 'Shop now',
    discover: 'Discover the routine',
    link: 'Read how to use',
    products: 'Product cards — the 11 approved products',
    pricePending: 'Price pending',
    addShort: 'Add',
  },
  ar: {
    note: 'معاينة التصميم، الخطوة 3.1 — خط العناوين مؤقت، ونص الواجهة مؤقت، والأسعار في انتظار العميل.',
    eyebrow: 'الوكيل الرسمي في الإمارات · Laboratory André Zagozda',
    hero: 'عناية علمية بالبشرة، مختارة بعناية.',
    lead: 'نص مؤقت. العنوان والمقدمة النهائية من العميل.',
    palette: 'الألوان',
    onCream: 'نص على الكريمي',
    background: 'الخلفية الأساسية',
    largeOnly: 'للعناوين الكبيرة والأيقونات فقط',
    type: 'الخطوط',
    display: 'العناوين',
    bodyLabel: 'النص · IBM Plex Sans Arabic',
    sample: 'عناية لطيفة وفعّالة لكل أنواع البشرة.',
    arOptions: 'اختيارات خط العناوين العربي (العميل يختار)',
    buttons: 'الأزرار والروابط',
    add: 'أضف إلى السلة',
    shop: 'تسوّقي الآن',
    discover: 'اكتشفي الروتين',
    link: 'طريقة الاستخدام',
    products: 'كروت المنتجات — المنتجات الـ 11 المعتمدة',
    pricePending: 'السعر قريباً',
    addShort: 'أضف',
  },
}

export default async function DesignPreview({ params }: { params: Promise<{ locale: string }> }) {
  if (process.env.NODE_ENV === 'production' && process.env.DESIGN_PREVIEW !== '1') notFound()
  const { locale } = await params
  if (!isLocale(locale)) notFound()
  const meta = localeMeta[locale]
  const L = meta.dir === 'rtl' ? t.ar : t.en
  const rtl = meta.dir === 'rtl'

  const payload = await getPayload({ config })
  const { docs } = await payload.find({
    collection: 'products',
    locale,
    where: { status: { equals: 'published' } },
    sort: 'sortOrder',
    depth: 1,
    limit: 50,
  })

  const fontVars = [display.variable, body.variable, bodyAr.variable, alexandria.variable, readex.variable].join(' ')
  const style = rtl ? ({ '--font-body': 'var(--font-body-ar)', '--font-display': 'var(--font-ar-opt1)' } as CSSProperties) : undefined

  return (
    <div className={`${fontVars} rv-root ${s.page}`} style={style}>
      <div className={s.note} role="note">{L.note}</div>
      <header className={s.bar}>
        <span className={s.wordmark}>ROVAN</span>
        <span>{rtl ? 'English' : 'العربية'}</span>
      </header>

      <section className={s.hero}>
        <div className={s.eyebrow}>{L.eyebrow}</div>
        <h1 className={s.display}>{L.hero}</h1>
        <p className={s.lead}>{L.lead}</p>
      </section>

      <section className={s.section}>
        <h2 className={s.h2}>{L.products}</h2>
        <div className={s.grid}>
          {docs.map((p) => {
            const c = p.colorTheme ?? {}
            const cardStyle = {
              '--product-accent': c.accent ?? undefined,
              '--product-deep': c.deep ?? undefined,
              '--product-tint': c.tint ?? undefined,
            } as CSSProperties
            const line = typeof p.line === 'object' && p.line ? p.line.name : ''
            return (
              <article key={p.id} className={s.card} style={cardStyle}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img className={s.cardImg} src={`/preview/${p.slug}.webp`} alt={p.packName ?? ''} />
                <div className={s.cardBody}>
                  <span className={s.line}>{line}</span>
                  <span className={s.name} dir="ltr" style={{ textAlign: rtl ? 'right' : 'left' }}>{p.packName}</span>
                  <span className={s.tagline}>{p.tagline}</span>
                  <div className={s.cardFoot}>
                    <span className={s.price}>{L.pricePending}</span>
                    <button className={s.btn} type="button">{L.addShort}</button>
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      </section>

      <section className={s.section}>
        <h2 className={s.h2}>{L.palette}</h2>
        <div className={s.swatches}>
          {palette.map((c) => {
            const r = contrast(c.hex, '#F5EEE2')
            return (
              <div key={c.hex} className={s.swatch}>
                <div className={s.chip} style={{ background: c.hex, color: c.fg }}>{c.name}</div>
                <div className={s.meta}>
                  <strong dir="ltr">{c.hex}</strong>
                  {c.hex === '#F5EEE2' ? (
                    L.background
                  ) : (
                    <>
                      {L.onCream}: <span dir="ltr">{r.toFixed(2)}:1</span>{' '}
                      <span className={r >= 4.5 ? s.pass : s.fail}>{r >= 4.5 ? 'AA ✓' : L.largeOnly}</span>
                    </>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </section>

      <section className={s.section}>
        <h2 className={s.h2}>{L.type}</h2>
        <div className={s.typeRow}>
          <span className={s.typeLabel}>{L.display}</span>
          <span className={s.display} style={{ fontSize: 'var(--rv-text-2xl)', margin: 0 }}>{rtl ? 'روفان' : 'ROVAN Skin'}</span>
        </div>
        <div className={s.typeRow}>
          <span className={s.typeLabel}>{L.bodyLabel}</span>
          <span style={{ fontSize: 'var(--rv-text-lg)' }}>{L.sample}</span>
        </div>
        {rtl && (
          <>
            <h3 className={s.h2} style={{ fontSize: 'var(--rv-text-xl)', marginBlockStart: 'var(--rv-space-8)' }}>{L.arOptions}</h3>
            <div className={s.optRow}>
              {[
                { label: '1 · Alexandria', font: 'var(--font-ar-opt1)' },
                { label: '2 · Readex Pro', font: 'var(--font-ar-opt2)' },
                { label: '3 · IBM Plex Sans Arabic Bold', font: 'var(--font-body-ar)' },
              ].map((o) => (
                <div key={o.label} className={s.opt}>
                  <div className={s.typeLabel} dir="ltr">{o.label}</div>
                  <div className={s.optSample} style={{ fontFamily: o.font }}>عناية علمية بالبشرة</div>
                </div>
              ))}
            </div>
          </>
        )}
      </section>

      <section className={s.section}>
        <h2 className={s.h2}>{L.buttons}</h2>
        <div className={s.buttons}>
          <button className={s.btnPrimary} type="button">{L.shop}</button>
          <button className={s.btnSecondary} type="button">{L.discover}</button>
          <a className={s.link} href="#">{L.link}</a>
        </div>
      </section>
    </div>
  )
}
