import { z } from 'zod'

export const ShippingZoneIndexParamsSchema = z.object({
  query: z.string().optional(),
  page: z.coerce.number().positive().optional(),
  pageSize: z.coerce.number().positive().optional(),
  isActive: z.coerce.boolean().optional(),
})

export type ShippingZoneIndexParams = z.infer<typeof ShippingZoneIndexParamsSchema>
