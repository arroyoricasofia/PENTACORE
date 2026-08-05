import { z } from 'zod'

export const WarehouseShowParamsRawSchema = z.object({
  includeAllScope: z.coerce.boolean().optional(),
  include_all_scope: z.coerce.boolean().optional(),
})

export const WarehouseShowParamsSchema = WarehouseShowParamsRawSchema.transform((data) => ({
  includeAllScope: data.includeAllScope ?? data.include_all_scope ?? false,
}))

export type WarehouseShowParamsRaw = z.input<typeof WarehouseShowParamsRawSchema>
export type WarehouseShowParams = z.output<typeof WarehouseShowParamsSchema>
