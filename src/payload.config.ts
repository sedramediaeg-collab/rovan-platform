import path from 'path'
import { fileURLToPath } from 'url'
import { buildConfig } from 'payload'
import { postgresAdapter } from '@payloadcms/db-postgres'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import { en } from '@payloadcms/translations/languages/en'
import { ar } from '@payloadcms/translations/languages/ar'
import sharp from 'sharp'

import { Users } from './collections/Users'
import { Media } from './collections/Media'
import { Brands } from './collections/Brands'
import { ProductLines } from './collections/ProductLines'
import { Categories } from './collections/Categories'
import { Ingredients } from './collections/Ingredients'
import { Products } from './collections/Products'
import { Variants } from './collections/Variants'
import { Routines } from './collections/Routines'
import { AuditLogs } from './collections/AuditLogs'
import { auditHooks } from './hooks/audit'
import { MAX_UPLOAD_BYTES } from './hooks/secureUpload'
import type { CollectionConfig } from 'payload'

/** Adds audit logging to every collection that changes business data. */
const withAudit = (c: CollectionConfig): CollectionConfig => ({
  ...c,
  hooks: {
    ...c.hooks,
    beforeChange: [...(c.hooks?.beforeChange ?? []), ...auditHooks.beforeChange],
    afterChange: [...(c.hooks?.afterChange ?? []), ...auditHooks.afterChange],
    afterDelete: [...(c.hooks?.afterDelete ?? []), ...auditHooks.afterDelete],
  },
})

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

if (!process.env.PAYLOAD_SECRET) throw new Error('PAYLOAD_SECRET is not set')
if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not set')

export default buildConfig({
  serverURL: siteUrl,
  secret: process.env.PAYLOAD_SECRET,
  admin: {
    user: Users.slug,
    avatar: 'default', // no Gravatar: avoids sending admin email hashes to a third party
    meta: { titleSuffix: ' — ROVAN Admin' },
    importMap: { baseDir: path.resolve(dirname) },
  },
  i18n: { supportedLanguages: { en, ar }, fallbackLanguage: 'en' },
  localization: {
    locales: [
      { code: 'en', label: 'English' },
      { code: 'ar-AE', label: 'العربية (الإمارات)', rtl: true, fallbackLocale: 'en' },
      { code: 'ar-SA', label: 'العربية (السعودية)', rtl: true, fallbackLocale: ['ar-AE', 'en'] },
    ],
    defaultLocale: 'en',
    fallback: true,
  },
  collections: [
    ...[Users, Media, Brands, ProductLines, Categories, Ingredients, Products, Variants, Routines].map(withAudit),
    AuditLogs,
  ],
  // Only our own origin may call the API with cookies.
  cors: [siteUrl],
  csrf: [siteUrl],
  upload: { limits: { fileSize: MAX_UPLOAD_BYTES } },
  debug: false,
  editor: lexicalEditor(),
  db: postgresAdapter({
    pool: { connectionString: process.env.DATABASE_URL, max: 10 },
    migrationDir: path.resolve(dirname, 'migrations'),
  }),
  typescript: { outputFile: path.resolve(dirname, 'payload-types.ts') },
  sharp,
  graphQL: { disablePlaygroundInProduction: true },
})
