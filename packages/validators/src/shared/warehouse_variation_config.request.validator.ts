import { z } from 'zod'

const AllWarehousesConfigSchema = z.object({
  scope: z.literal('all'),
  alert_level: z.coerce.number(),
  critical_level: z.coerce.number(),
})

const SpecificWarehouseConfigSchema = z.object({
  scope: z.literal('specific'),
  warehouseId: z.uuid(),
  alert_level: z.coerce.number(),
  critical_level: z.coerce.number(),
})

export const WarehouseVariationConfigRequestSchema = z.object({
  config: z.union([AllWarehousesConfigSchema, SpecificWarehouseConfigSchema]),
})

export type WarehouseVariationConfigRequest = z.infer<typeof WarehouseVariationConfigRequestSchema>
