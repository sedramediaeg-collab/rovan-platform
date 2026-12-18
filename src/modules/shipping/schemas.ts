import { z } from 'zod'
import { Id, Text } from '../common/schemas'
import { SHIPMENT_STATUSES } from '../orders/stateMachine'

/** POST /api/admin/orders/{id}/shipments — manual or carrier mode, chosen per order (SHIPPING_INTEGRATION.md). */
export const CreateShipment = z.discriminatedUnion('mode', [
  z.strictObject({
    mode: z.literal('manual'),
    providerId: Id,
    items: z.array(z.strictObject({ orderItemId: Id, qty: z.number().int().min(1).max(100) })).min(1).max(100),
    trackingNumber: Text(80).optional(),
    trackingUrl: z.url({ protocol: /^https$/ }).max(500).optional(),
    eta: z.iso.date().optional(),
    note: Text(1000).optional(),
  }),
  z.strictObject({
    mode: z.literal('carrier'),
    providerId: Id,
    items: z.array(z.strictObject({ orderItemId: Id, qty: z.number().int().min(1).max(100) })).min(1).max(100),
    serviceCode: z.string().min(1).max(40).regex(/^[A-Za-z0-9_-]+$/).optional(),
    note: Text(1000).optional(),
  }),
])

/** POST /api/admin/shipments/{id}/status — manual status update. */
export const UpdateShipmentStatus = z.strictObject({
  status: z.enum(SHIPMENT_STATUSES),
  note: Text(1000).optional(),
  occurredAt: z.iso.datetime({ offset: true }).optional(),
})
