import { describe, expect, it } from 'vitest'
import { allowedNext, canTransition, machines, orderMachine, paymentMachine } from '@/modules/orders/stateMachine'

describe('state machines', () => {
  for (const [name, m] of Object.entries(machines)) {
    describe(name, () => {
      const states = Object.keys(m.transitions)
      it('has no transitions out of terminal states', () => {
        for (const t of m.terminal) expect(Object.keys(m.transitions[t as never])).toEqual([])
      })
      it('only targets known states', () => {
        for (const s of states) for (const to of Object.keys(m.transitions[s as never])) expect(states).toContain(to)
      })
      it('reaches every state from an initial state', () => {
        const seen = new Set<string>(m.initial)
        const queue = [...m.initial] as string[]
        while (queue.length) {
          const s = queue.shift()!
          for (const to of Object.keys(m.transitions[s as never])) if (!seen.has(to)) (seen.add(to), queue.push(to))
        }
        expect([...seen].sort()).toEqual([...states].sort())
      })
    })
  }

  it('marks an order paid only from the system (verified provider event)', () => {
    expect(canTransition(orderMachine, 'pending_payment', 'paid', 'system')).toBe(true)
    expect(canTransition(orderMachine, 'pending_payment', 'paid', 'admin')).toBe(false)
    expect(canTransition(orderMachine, 'pending_payment', 'paid', 'customer')).toBe(false)
    expect(canTransition(paymentMachine, 'unpaid', 'paid', 'admin')).toBe(false)
  })
  it('lets a customer cancel only an unpaid order', () => {
    expect(allowedNext(orderMachine, 'pending_payment', 'customer')).toEqual(['cancelled'])
    expect(allowedNext(orderMachine, 'paid', 'customer')).toEqual([])
  })
  it('does not allow skipping straight to delivered or reopening', () => {
    expect(canTransition(orderMachine, 'paid', 'delivered', 'admin')).toBe(false)
    expect(canTransition(orderMachine, 'cancelled', 'pending_payment', 'admin')).toBe(false)
    expect(canTransition(orderMachine, 'delivered', 'cancelled', 'admin')).toBe(false)
  })
  it('keeps refunds on the payment status', () => {
    expect(canTransition(paymentMachine, 'paid', 'refunded', 'admin')).toBe(true)
    expect(canTransition(paymentMachine, 'refunded', 'paid', 'system')).toBe(false)
  })
})
