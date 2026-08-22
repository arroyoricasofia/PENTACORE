import { z } from 'zod'

export const CustomerProductDiscountIndexRequestSchemaRaw = z.object({
  page: z.coerce.number().int().positive().default(1),
  query: z.string().optional(),
  page_size: z.coerce.number().int().positive().max(1000).default(20),
  category: z.coerce.number().int().positive().optional(),
  sub_category: z.coerce.number().int().positive().optional(),
  status: z
    .enum([
      'ALL',
      'APPROVED',
      'PENDING',
      'PENDING_ADJUSTMENT',
      'REJECTED',
      'NO_RECORD',
      'all',
      'approved',
      'pending',
      'pending_adjustment',
      'rejected',
      'no_record',
    ])
    .optional()
    .default('ALL'),
})

export const CustomerProductDiscountIndexRequestSchema = CustomerProductDiscountIndexRequestSchemaRaw.transform(
  (data) => ({
    page: data.page,
    query: data.query,
    category: data.category,
    subCategory: data.sub_category,
    pageSize: data.page_size,
    status: (data.status?.toUpperCase() ?? 'ALL') as
      | 'ALL'
      | 'APPROVED'
      | 'PENDING'
      | 'PENDING_ADJUSTMENT'
      | 'REJECTED'
      | 'NO_RECORD',
  })
)

export type CustomerProductDiscountIndexRequestRaw = z.infer<typeof CustomerProductDiscountIndexRequestSchemaRaw>
export type CustomerProductDiscountIndexRequest = z.infer<typeof CustomerProductDiscountIndexRequestSchema>

export const CustomerProductDiscountCreateRequestSchemaRaw = z.object({
  variation_id: z.coerce.number().int().positive('Variation ID must be a positive integer').optional(),
  variationId: z.coerce.number().int().positive('Variation ID must be a positive integer').optional(),
  price: z.coerce.number().min(0, 'Price must be greater than or equal to 0'),
}).refine((data) => data.variation_id !== undefined || data.variationId !== undefined, {
  message: 'Variation ID is required',
  path: ['variationId'],
})

export const CustomerProductDiscountCreateRequestSchema = CustomerProductDiscountCreateRequestSchemaRaw.transform(
  (data) => ({
    variationId: (data.variationId ?? data.variation_id)!,
    price: data.price,
  })
)

export type CustomerProductDiscountCreateRequestRaw = z.infer<typeof CustomerProductDiscountCreateRequestSchemaRaw>
export type CustomerProductDiscountCreateRequest = z.infer<typeof CustomerProductDiscountCreateRequestSchema>

export const CustomerProductDiscountUpdateRequestSchemaRaw = z.object({
  price: z.coerce.number().min(0, 'Price must be greater than or equal to 0'),
})

export const CustomerProductDiscountUpdateRequestSchema = CustomerProductDiscountUpdateRequestSchemaRaw.transform(
  (data) => ({
    price: data.price,
  })
)

export type CustomerProductDiscountUpdateRequestRaw = z.infer<typeof CustomerProductDiscountUpdateRequestSchemaRaw>
export type CustomerProductDiscountUpdateRequest = z.infer<typeof CustomerProductDiscountUpdateRequestSchema>
