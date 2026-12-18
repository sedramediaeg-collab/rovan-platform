import sharp from 'sharp'
import { describe, expect, it } from 'vitest'
import { MAX_UPLOAD_BYTES, secureUpload } from '@/hooks/secureUpload'

const png = (w: number, h: number) =>
  sharp({ create: { width: w, height: h, channels: 3, background: '#572828' } }).png().toBuffer()

// Minimal stand-in for the hook arguments Payload passes.
const run = async (file: { name: string; size: number; data: Buffer }) => {
  const args = { req: { file }, data: {} as Record<string, unknown> }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const out = (await secureUpload({ args, operation: 'create' } as any)) as typeof args
  return { args: out, file }
}

describe('secureUpload', () => {
  it('accepts a normal image and stores it under a random name', async () => {
    const data = await png(400, 300)
    const { args, file } = await run({ name: '../../etc/evil name.PNG', size: data.length, data })
    expect(file.name).toMatch(/^[0-9a-f-]{36}\.png$/)
    expect(args.data.sourceFile).toBe('../../etc/evil name.PNG')
  })

  it('rejects disallowed extensions', async () => {
    const data = Buffer.from('<?php echo 1;')
    await expect(run({ name: 'shell.php', size: data.length, data })).rejects.toThrow(/not allowed/)
  })

  it('rejects files over the size limit', async () => {
    const data = await png(100, 100)
    await expect(run({ name: 'big.png', size: MAX_UPLOAD_BYTES + 1, data })).rejects.toThrow(/15 MB/)
  })

  it('rejects images that are too small', async () => {
    const data = await png(10, 10)
    await expect(run({ name: 'tiny.png', size: data.length, data })).rejects.toThrow(/between/)
  })

  it('rejects data that is not a readable image', async () => {
    const data = Buffer.from('not an image at all')
    await expect(run({ name: 'fake.jpg', size: data.length, data })).rejects.toThrow(/could not be read/)
  })
})
