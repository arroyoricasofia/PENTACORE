import { z } from 'zod'

export const SupplierStockStatusEnum = z.enum(['NOT_CONTACTED', 'CONTACTED', 'RESPONDED'])
export type SupplierStockStatus = z.infer<typeof SupplierStockStatusEnum>

export const SupplierStockVariationParamSchema = z.object({
  variationId: z.coerce.number().int().positive('Variation ID must be a positive integer'),
})

export type SupplierStockVariationParam = z.infer<typeof SupplierStockVariationParamSchema>

export const SupplierStockCommitmentItemSchemaRaw = z
  .object({
    supplier_id: z.string().uuid('Invalid supplier ID'),
    status: z.string().optional().default('NOT_CONTACTED'),
    quantity_promised: z.coerce
      .number()
      .int('Quantity must be an integer')
      .min(0, 'Quantity promised cannot be negative')
      .nullable()
      .optional(),
    price: z.coerce
      .number()
      .positive('Price must be greater than 0')
      .nullable()
      .optional(),
  })
  .refine(
    (data) => data.status !== 'RESPONDED' || (data.price !== null && data.price !== undefined),
    {
      path: ['price'],
      message: 'A positive price is required when a supplier has responded',
    }
  )

export const SupplierStockCommitmentItemSchema = SupplierStockCommitmentItemSchemaRaw.transform(
  (data) => ({
    supplierId: data.supplier_id,
    status: data.status || 'NOT_CONTACTED',
    quantityPromised: data.quantity_promised !== undefined ? data.quantity_promised : null,
    price: data.price !== undefined ? data.price : null,
  })
)

export const UpdateSupplierStocksRequestSchemaRaw = z.object({
  commitments: z
    .array(SupplierStockCommitmentItemSchemaRaw)
    .min(1, 'At least one commitment item is required'),
})

export const UpdateSupplierStocksRequestSchema = z.object({
  commitments: z
    .array(SupplierStockCommitmentItemSchema)
    .min(1, 'At least one commitment item is required'),
})

export type SupplierStockCommitmentItemRaw = z.input<typeof SupplierStockCommitmentItemSchemaRaw>
export type SupplierStockCommitmentItem = z.infer<typeof SupplierStockCommitmentItemSchema>
export type UpdateSupplierStocksRequestRaw = z.input<typeof UpdateSupplierStocksRequestSchemaRaw>
export type UpdateSupplierStocksRequest = z.infer<typeof UpdateSupplierStocksRequestSchema>
