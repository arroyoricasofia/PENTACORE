import { z } from 'zod'

export const WarehouseAvailabilityRequestSchema = z.object({
  items: z.array(
    z.object({
      variationId: z.number().int().min(1),
      quantity: z.number().int().min(1),
    })
  ),
})

export type WarehouseAvailabilityRequest = z.infer<typeof WarehouseAvailabilityRequestSchema>
