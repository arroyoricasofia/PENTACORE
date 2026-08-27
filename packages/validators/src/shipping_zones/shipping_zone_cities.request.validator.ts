import { z } from 'zod'

export const ShippingZoneCitiesRequestSchema = z.object({
  cityCodes: z.array(z.string()).min(1),
})

export type ShippingZoneCitiesRequest = z.infer<typeof ShippingZoneCitiesRequestSchema>
