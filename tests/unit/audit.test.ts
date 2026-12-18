import { describe, expect, it } from 'vitest'
import { diff, normalize } from '@/hooks/audit'

const doc = (id: number) => ({ id, name: `Doc ${id}`, createdAt: '2026-01-01', updatedAt: '2026-01-02' })

describe('audit diff', () => {
  it('records only fields that changed', () => {
    expect(diff({ name: 'a', tagline: 'x' }, { name: 'a', tagline: 'y' })).toEqual({ tagline: { from: 'x', to: 'y' } })
  })

  it('treats a populated relation and its bare id as the same value', () => {
    expect(diff({ brand: doc(1), concerns: [doc(2), doc(3)] }, { brand: 1, concerns: [2, 3] })).toEqual({})
  })

  it('records a real relation change', () => {
    expect(diff({ brand: doc(1) }, { brand: 2 })).toEqual({ brand: { from: 1, to: 2 } })
  })

  it('never records secrets', () => {
    const out = diff({ password: 'a', hash: 'h1', salt: 's1', apiKey: 'k' }, { password: 'b', hash: 'h2', salt: 's2', apiKey: 'k2' })
    expect(out).toEqual({})
  })

  it('ignores bookkeeping fields', () => {
    expect(diff({ updatedAt: '1', loginAttempts: 0, lockUntil: null }, { updatedAt: '2', loginAttempts: 3, lockUntil: 'x' })).toEqual({})
  })

  it('ignores join fields, which are not stored on the document', () => {
    expect(normalize({ docs: [doc(1)], hasNextPage: false })).toBeUndefined()
  })

  it('records every field on create', () => {
    expect(diff(undefined, { name: 'n' })).toEqual({ name: { from: undefined, to: 'n' } })
  })
})
