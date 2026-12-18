/**
 * Frozen state machines for orders (DATABASE.md §4). Order, payment and fulfilment status are
 * separate fields; each changes only through these transitions, and every change writes
 * order_status_history in the same transaction (enforced in the orders service, Phase 4).
 *
 * Guards that need data (e.g. "COD only", "refund issued first") live in the service; this file
 * defines which moves exist at all and who may trigger them.
 */

export type Actor = 'system' | 'admin' | 'customer'

type Machine<S extends string> = {
  initial: readonly S[]
  terminal: readonly S[]
  transitions: Readonly<Record<S, Partial<Record<S, readonly Actor[]>>>>
}

const sys = ['system'] as const
const adm = ['admin'] as const
const sysAdm = ['system', 'admin'] as const

export const ORDER_STATUSES = ['pending_payment', 'paid', 'processing', 'confirmed', 'shipped', 'delivered', 'cancelled'] as const
export type OrderStatus = (typeof ORDER_STATUSES)[number]

export const orderMachine: Machine<OrderStatus> = {
  initial: ['pending_payment'],
  terminal: ['delivered', 'cancelled'],
  transitions: {
    // paid only from a verified provider event, never from the browser redirect
    pending_payment: { paid: sys, confirmed: adm /* COD acceptance; service checks method = cod */, cancelled: ['system', 'admin', 'customer'] },
    paid: { processing: sysAdm, cancelled: adm /* service requires a refund */ },
    processing: { confirmed: adm, cancelled: adm },
    confirmed: { shipped: sysAdm /* set when the first shipment is created */, cancelled: adm },
    shipped: { delivered: sysAdm },
    delivered: {},
    cancelled: {},
  },
}

/** Refund states live here, not on the order status. */
export const PAYMENT_STATUSES = ['unpaid', 'cod_due', 'authorized', 'paid', 'failed', 'voided', 'cod_collected', 'partially_refunded', 'refunded'] as const
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number]

export const paymentMachine: Machine<PaymentStatus> = {
  initial: ['unpaid', 'cod_due'],
  terminal: ['voided', 'refunded'],
  transitions: {
    unpaid: { authorized: sys, paid: sys, failed: sys, voided: sysAdm },
    failed: { authorized: sys, paid: sys, failed: sys, voided: sysAdm }, // retry-payment creates a new attempt
    authorized: { paid: sysAdm /* capture */, voided: sysAdm },
    paid: { partially_refunded: sysAdm, refunded: sysAdm },
    partially_refunded: { partially_refunded: sysAdm, refunded: sysAdm },
    cod_due: { cod_collected: adm, voided: sysAdm },
    cod_collected: { partially_refunded: adm, refunded: adm },
    voided: {},
    refunded: {},
  },
}

export const FULFILMENT_STATUSES = ['unfulfilled', 'partially_shipped', 'shipped', 'delivery_failed', 'delivered', 'returned', 'cancelled'] as const
export type FulfilmentStatus = (typeof FULFILMENT_STATUSES)[number]

export const fulfilmentMachine: Machine<FulfilmentStatus> = {
  initial: ['unfulfilled'],
  terminal: ['returned', 'cancelled'],
  transitions: {
    unfulfilled: { partially_shipped: sysAdm, shipped: sysAdm, cancelled: sysAdm },
    partially_shipped: { shipped: sysAdm, delivery_failed: sysAdm },
    shipped: { delivered: sysAdm, delivery_failed: sysAdm, returned: sysAdm },
    delivery_failed: { shipped: sysAdm /* re-attempt */, returned: sysAdm },
    delivered: { returned: adm },
    returned: {},
    cancelled: {},
  },
}

/** Shipment status (one order can have several shipments). Carrier events map onto these. */
export const SHIPMENT_STATUSES = ['pending', 'label_created', 'picked_up', 'in_transit', 'out_for_delivery', 'delivered', 'failed', 'returned', 'cancelled'] as const
export type ShipmentStatus = (typeof SHIPMENT_STATUSES)[number]

export const shipmentMachine: Machine<ShipmentStatus> = {
  initial: ['pending'],
  terminal: ['delivered', 'returned', 'cancelled'],
  transitions: {
    pending: { label_created: sysAdm, picked_up: sysAdm, cancelled: sysAdm },
    label_created: { picked_up: sysAdm, cancelled: sysAdm },
    picked_up: { in_transit: sysAdm, out_for_delivery: sysAdm, delivered: sysAdm, failed: sysAdm },
    in_transit: { out_for_delivery: sysAdm, delivered: sysAdm, failed: sysAdm, returned: sysAdm },
    out_for_delivery: { delivered: sysAdm, failed: sysAdm },
    failed: { out_for_delivery: sysAdm /* re-attempt */, returned: sysAdm },
    delivered: {},
    returned: {},
    cancelled: {},
  },
}

export const machines = { order: orderMachine, payment: paymentMachine, fulfilment: fulfilmentMachine, shipment: shipmentMachine }

export function canTransition<S extends string>(m: Machine<S>, from: S, to: S, actor: Actor): boolean {
  return m.transitions[from]?.[to]?.includes(actor) ?? false
}

export function allowedNext<S extends string>(m: Machine<S>, from: S, actor: Actor): S[] {
  const t = m.transitions[from] ?? {}
  return (Object.keys(t) as S[]).filter((to) => t[to]?.includes(actor))
}
