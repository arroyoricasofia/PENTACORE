import { z } from 'zod'

export const ShippingZoneUpdateRequestSchema = z.object({
  name: z.string().min(1).optional(),
  isActive: z.boolean().optional(),
})

export type ShippingZoneUpdateRequest = z.infer<typeof ShippingZoneUpdateRequestSchema>
