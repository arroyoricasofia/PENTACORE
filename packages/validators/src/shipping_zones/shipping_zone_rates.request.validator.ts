import { z } from 'zod'
import { ShippingZoneRateItemSchema } from './shipping_zone_create.request.validator.js'

export const ShippingZoneRatesRequestSchema = z.object({
  rates: z.array(ShippingZoneRateItemSchema).min(1),
})

export type ShippingZoneRatesRequest = z.infer<typeof ShippingZoneRatesRequestSchema>
