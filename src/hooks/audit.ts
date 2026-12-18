import crypto from 'crypto'
import type { CollectionAfterChangeHook, CollectionAfterDeleteHook, CollectionBeforeChangeHook, PayloadRequest } from 'payload'

const NEVER_LOG = new Set(['password', 'hash', 'salt', 'resetPasswordToken', 'resetPasswordExpiration', 'apiKey', 'apiKeyIndex', 'sessions'])
// Bookkeeping fields that change on their own and would only add noise.
const IGNORE = new Set(['updatedAt', 'createdAt', '_status', 'loginAttempts', 'lockUntil', 'resetPasswordRequestedAt'])

const isDoc = (v: unknown): v is { id: unknown } =>
  typeof v === 'object' && v !== null && 'id' in v && ('createdAt' in v || 'updatedAt' in v)

/**
 * Payload gives previousDoc and doc at different depths (populated documents vs bare ids).
 * Reduce related documents to their id so only real changes are recorded.
 */
export const normalize = (v: unknown): unknown => {
  if (Array.isArray(v)) return v.map(normalize)
  if (isDoc(v)) return v.id
  if (typeof v === 'object' && v !== null) {
    // join fields ({ docs, hasNextPage }) are computed from other collections, not stored here
    if ('docs' in v && 'hasNextPage' in v) return undefined
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, normalize(x)]))
  }
  return v
}

export const requestId = (req: PayloadRequest): string => {
  const fromHeader = req.headers?.get?.('x-request-id')
  if (fromHeader && /^[\w-]{8,64}$/.test(fromHeader)) return fromHeader
  const ctx = req.context as { requestId?: string }
  ctx.requestId ??= crypto.randomUUID()
  return ctx.requestId
}

const truncatedIp = (req: PayloadRequest): string | undefined => {
  const raw = req.headers?.get?.('x-forwarded-for')?.split(',')[0]?.trim()
  if (!raw) return undefined
  if (raw.includes('.')) return raw.split('.').slice(0, 3).join('.') + '.0'
  return raw.split(':').slice(0, 3).join(':') + '::'
}

/** Field-level diff of top-level fields, with secrets removed. */
export const diff = (before: Record<string, unknown> | undefined, after: Record<string, unknown>) => {
  const out: Record<string, { from: unknown; to: unknown }> = {}
  const keys = new Set([...Object.keys(before ?? {}), ...Object.keys(after)])
  for (const k of keys) {
    if (NEVER_LOG.has(k) || IGNORE.has(k)) continue
    const a = normalize(before?.[k])
    const b = normalize(after[k])
    if (JSON.stringify(a) !== JSON.stringify(b)) out[k] = { from: before ? a : undefined, to: b }
  }
  return out
}

const write = async (req: PayloadRequest, data: Record<string, unknown>) => {
  const user = req.user as { id: number | string; email?: string; collection?: string } | null
  if (!user || user.collection !== 'users') return // only admin actions; system/seed actions are not attributed
  try {
    await req.payload.create({
      collection: 'audit-logs',
      overrideAccess: true,
      req,
      data: { actor: user.id, actorEmail: user.email, requestId: requestId(req), ip: truncatedIp(req), ...data } as never,
    })
  } catch (err) {
    req.payload.logger.error({ err, msg: 'audit log write failed', requestId: requestId(req) })
  }
}

/** Payload removes the password from `data` before afterChange, so note it here. */
export const auditBeforeChange: CollectionBeforeChangeHook = ({ collection, data, req }) => {
  if (collection.auth && typeof data?.password === 'string' && data.password) {
    ;(req.context as { auditPasswordChanged?: boolean }).auditPasswordChanged = true
  }
  return data
}

export const auditAfterChange: CollectionAfterChangeHook = async ({ collection, doc, previousDoc, operation, req }) => {
  const changes: Record<string, { from: unknown; to: unknown }> = diff(operation === 'create' ? undefined : previousDoc, doc)
  // Record that a password was set or changed, never the value.
  const ctx = req.context as { auditPasswordChanged?: boolean }
  if (ctx.auditPasswordChanged) {
    changes.password = { from: '[hidden]', to: '[changed]' }
    ctx.auditPasswordChanged = false
  }
  if (operation === 'update' && Object.keys(changes).length === 0) return doc
  await write(req, {
    action: operation,
    resource: collection.slug,
    resourceId: String(doc.id),
    summary: `${operation} ${collection.slug} #${doc.id}`,
    changes,
  })
  return doc
}

export const auditAfterDelete: CollectionAfterDeleteHook = async ({ collection, doc, req }) => {
  await write(req, {
    action: 'delete',
    resource: collection.slug,
    resourceId: String(doc.id),
    summary: `delete ${collection.slug} #${doc.id}`,
    changes: diff(doc, {}),
  })
  return doc
}

export const auditHooks = { beforeChange: [auditBeforeChange], afterChange: [auditAfterChange], afterDelete: [auditAfterDelete] }
