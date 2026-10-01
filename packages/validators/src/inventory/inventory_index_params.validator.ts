import { z } from 'zod'
import {InventoryReportTime, InventoryStatus, ProductType} from '@pentacore/models';

export const InventoryWarehouseScopeSchema = z
  .preprocess(
    (val) => (val === '' || val === null || val === undefined ? undefined : val),
    z.union([z.uuid(), z.literal('all')]).optional()
  )
  .nullable()
  .optional()

export const InventoryIndexRequestSchemaRaw = z.object({
  page: z.coerce.number().int().positive().default(1),
  query: z.string().optional(),
  category: z.coerce.number().optional(),
  subCategory: z.coerce.number().optional(),
  status: z
    .preprocess((val) => {
      if (val === undefined || val === null || val === '' || val === 'null' || val === 'undefined') {
        return undefined
      }
      const array = Array.isArray(val) ? val : [val]
      const filtered = array.filter(
        (item) =>
          item !== undefined &&
          item !== null &&
          item !== '' &&
          item !== 'null' &&
          item !== 'undefined' &&
          item !== 'all'
      )
      return filtered.length > 0 ? filtered : undefined
    }, z.enum(InventoryStatus).array().optional())
    .optional(),
  type: z.enum(ProductType).optional(),
  time: z.enum(InventoryReportTime).default(InventoryReportTime.CLOSING),
  date: z.coerce.date().optional(),
  page_size: z.coerce.number().int().positive().max(100).default(20),
  warehouse_id: InventoryWarehouseScopeSchema,
  include_all: z
    .preprocess((val) => val === 'true' || val === true || val === 1 || val === '1', z.boolean())
    .optional()
    .default(false),
  has_movement: z
    .preprocess((val) => {
      if (val === 'true' || val === true || val === 1 || val === '1') return true
      if (val === 'false' || val === false || val === 0 || val === '0') return false
      return undefined
    }, z.boolean())
    .optional(),
  supplier_id: z.string().optional(),
  supplierId: z.string().optional(),
})

export const InventoryIndexRequestSchema = InventoryIndexRequestSchemaRaw.transform((data) => ({
    page: data.page,
    query: data.query,
    category: data.category,
    subCategory: data.subCategory,
    time: data.time,
    status: data.status,
    type: data.type,
    date: data.date,
    pageSize: data.page_size,
    warehouseId: data.warehouse_id,
    includeAll: data.include_all,
    hasMovement: data.has_movement ?? false,
    supplierId: data.supplierId ?? data.supplier_id,
}))

export type InventoryIndexRequestRaw = z.infer<typeof InventoryIndexRequestSchemaRaw>

export type InventoryIndexRequest = z.infer<typeof InventoryIndexRequestSchema>
