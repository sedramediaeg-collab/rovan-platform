import crypto from 'crypto'
import path from 'path'
import sharp from 'sharp'
import type { CollectionBeforeOperationHook } from 'payload'
import { APIError } from 'payload'

export const MAX_UPLOAD_BYTES = 15 * 1024 * 1024
const MAX_IMAGE_EDGE = 8000
const MIN_IMAGE_EDGE = 50
const ALLOWED_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.avif', '.svg', '.mp4'])

/**
 * Upload hardening on top of Payload's own checks (Payload already sniffs the real file
 * content against `mimeTypes` and scans SVGs for scripts):
 * - allow-list of extensions
 * - size limit
 * - raster image dimension limits (rejects decompression bombs and tiny junk)
 * - random storage filename, so user-supplied names never reach the file system or URLs
 */
export const secureUpload: CollectionBeforeOperationHook = async ({ args, operation }) => {
  if (operation !== 'create' && operation !== 'update') return args
  const file = args.req?.file
  if (!file) return args

  const ext = path.extname(file.name || '').toLowerCase()
  if (!ALLOWED_EXTENSIONS.has(ext)) throw new APIError('This file type is not allowed.', 400, undefined, true)
  if (file.size > MAX_UPLOAD_BYTES) throw new APIError('File is larger than 15 MB.', 400, undefined, true)

  if (ext !== '.svg' && ext !== '.mp4' && file.data?.length) {
    let meta: Awaited<ReturnType<ReturnType<typeof sharp>['metadata']>>
    try {
      meta = await sharp(file.data, { limitInputPixels: MAX_IMAGE_EDGE * MAX_IMAGE_EDGE }).metadata()
    } catch {
      throw new APIError('The image could not be read.', 400, undefined, true)
    }
    const { width = 0, height = 0 } = meta
    if (Math.max(width, height) > MAX_IMAGE_EDGE || Math.min(width, height) < MIN_IMAGE_EDGE) {
      throw new APIError(`Image must be between ${MIN_IMAGE_EDGE} and ${MAX_IMAGE_EDGE} px on each side.`, 400, undefined, true)
    }
  }

  // Keep the original name for editors, store under a random one.
  if (args.data && typeof args.data === 'object') {
    ;(args.data as Record<string, unknown>).sourceFile = file.name
  }
  file.name = `${crypto.randomUUID()}${ext === '.jpeg' ? '.jpg' : ext}`
  return args
}
