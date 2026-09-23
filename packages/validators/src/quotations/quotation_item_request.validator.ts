import { z } from 'zod'
import { SupplyType } from '@pentacore/models'

export const QuotationItemCreateRequestSchema = z.object({
  variationId: z.coerce.number().positive(),
  quantity: z.coerce.number().positive(),
  supply: z.enum(SupplyType).optional().default(SupplyType.GOOD),
  customPrice: z.coerce.number().positive().optional(),
  discountPrice: z.coerce.number().min(0).optional(),
})

export type QuotationItemCreateRequest = z.infer<typeof QuotationItemCreateRequestSchema>

export const QuotationItemUpdateRequestSchema = z.object({
  quantity: z.coerce.number().positive().optional(),
  supply: z.enum(SupplyType).optional(),
  customPrice: z.coerce.number().positive().optional(),
  discountPrice: z.coerce.number().min(0).optional(),
})

export type QuotationItemUpdateRequest = z.infer<typeof QuotationItemUpdateRequestSchema>

export const QuotationItemParamsSchema = z.object({
  quotation_id: z.uuid(),
  id: z.coerce.number().positive().optional()
})
