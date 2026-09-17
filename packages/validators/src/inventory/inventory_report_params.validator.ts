import { z } from 'zod'
import { type InventoryReportTimeframePreset } from '@pentacore/models'

export type { InventoryReportTimeframePreset }

export const InventoryReportTimeframePresetEnum = z.enum([
  'today',
  'yesterday',
  'this_week',
  'last_week',
  'this_month',
  'last_month',
  'this_quarter',
  'this_year',
  'custom',
])

export const InventoryReportWarehouseScopeSchema = z
  .union([z.string().uuid(), z.literal('all')])
  .optional()

export const InventoryReportParamsSchemaRaw = z.object({
  preset: InventoryReportTimeframePresetEnum.optional().default('this_month'),
  startDate: z.string().optional(),
  start_date: z.string().optional(),
  endDate: z.string().optional(),
  end_date: z.string().optional(),
  warehouseId: InventoryReportWarehouseScopeSchema,
  warehouse_id: InventoryReportWarehouseScopeSchema,
  supervisorId: z.uuid().optional(),
  supervisor_id: z.uuid().optional(),
  categoryId: z.coerce.number().int().positive().optional(),
  category_id: z.coerce.number().int().positive().optional(),
  subCategoryId: z.coerce.number().int().positive().optional(),
  sub_category_id: z.coerce.number().int().positive().optional(),
  search: z.string().optional(),
  query: z.string().optional(),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(500).default(50),
  page_size: z.coerce.number().int().positive().max(500).optional(),
  pageSize: z.coerce.number().int().positive().max(500).optional(),
})

export const InventoryReportParamsSchema = InventoryReportParamsSchemaRaw.transform((data) => ({
  preset: data.preset ?? 'this_month',
  startDate: data.startDate ?? data.start_date,
  endDate: data.endDate ?? data.end_date,
  warehouseId: data.warehouseId ?? data.warehouse_id ?? 'all',
  supervisorId: data.supervisorId ?? data.supervisor_id,
  categoryId: data.categoryId ?? data.category_id,
  subCategoryId: data.subCategoryId ?? data.sub_category_id,
  search: data.search ?? data.query,
  page: data.page,
  limit: data.pageSize ?? data.page_size ?? data.limit,
}))

export type InventoryReportParamsInput = z.input<typeof InventoryReportParamsSchemaRaw>
export type InventoryReportParamsRaw = z.infer<typeof InventoryReportParamsSchemaRaw>
export type InventoryReportParams = z.infer<typeof InventoryReportParamsSchema>

export const StockMovementTransactionFilterEnum = z
  .union([
    z.literal('TRANSFER'),
    z.literal('ADJUSTMENT'),
    z.literal('SALE'),
    z.literal('RETURN'),
    z.literal('PURCHASE'),
    z.literal('INVENTORY_RECEIPT'),
    z.literal('all'),
  ])
  .optional()

export const StockMovementReportParamsSchemaRaw = InventoryReportParamsSchemaRaw.extend({
  transactionType: StockMovementTransactionFilterEnum,
  transaction_type: StockMovementTransactionFilterEnum,
})

export const StockMovementReportParamsSchema = StockMovementReportParamsSchemaRaw.transform((data) => {
  const base = InventoryReportParamsSchema.parse(data)
  const transactionType = data.transactionType ?? data.transaction_type
  return {
    ...base,
    transactionType: transactionType === 'all' ? undefined : transactionType,
  }
})

export type StockMovementReportParamsInput = z.input<typeof StockMovementReportParamsSchemaRaw>
export type StockMovementReportParamsRaw = z.infer<typeof StockMovementReportParamsSchemaRaw>
export type StockMovementReportParams = z.infer<typeof StockMovementReportParamsSchema>
