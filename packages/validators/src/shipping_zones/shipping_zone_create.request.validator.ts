import { z } from 'zod'
import { ItemClass } from '@pentacore/models'

export const ShippingZoneRateItemSchema = z.object({
  warehouseId: z.string().uuid(),
  itemClass: z.enum(ItemClass),
  cost: z.coerce.number().min(0),
})

export type ShippingZoneRateItem = z.infer<typeof ShippingZoneRateItemSchema>

export const ShippingZoneCreateRequestSchema = z.object({
  name: z.string().min(1),
  isActive: z.boolean().optional().default(true),
  cityCodes: z.array(z.string()).optional(),
  rates: z.array(ShippingZoneRateItemSchema).optional(),
})

export type ShippingZoneCreateRequest = z.infer<typeof ShippingZoneCreateRequestSchema>
