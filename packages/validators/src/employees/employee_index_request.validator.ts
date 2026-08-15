import { z } from 'zod'
import { WarehouseScope } from '@pentacore/models'

export const EmployeeIndexRequestRawSchema = z.object({
  role: z.union([z.string(), z.array(z.string())]).optional(),
  scope: z.enum(WarehouseScope).optional(),
  warehouses: z.union([z.string(), z.array(z.string())]).optional(),
  warehouse: z.union([z.string(), z.array(z.string())]).optional(),
  specific_warehouse_only: z.coerce.boolean().optional(),
  specificWarehouseOnly: z.coerce.boolean().optional(),
  page: z.coerce.number().positive().optional().default(1),
  page_size: z.coerce.number().positive().optional(),
  pageSize: z.coerce.number().positive().optional(),
  search: z.string().optional(),
  status: z.string().optional(),
  sort_by: z.enum(['name_asc', 'name_desc', 'date_asc', 'date_desc', 'login_desc']).optional(),
  sortBy: z.enum(['name_asc', 'name_desc', 'date_asc', 'date_desc', 'login_desc']).optional(),
})

export const EmployeeIndexRequestSchema = EmployeeIndexRequestRawSchema.transform((data) => {
  const warehousesVal = data.warehouses ?? data.warehouse
  return {
    role: data.role ? (Array.isArray(data.role) ? data.role : [data.role]) : undefined,
    scope: data.scope,
    warehouses: warehousesVal ? (Array.isArray(warehousesVal) ? warehousesVal : [warehousesVal]) : undefined,
    specificWarehouseOnly: data.specificWarehouseOnly ?? data.specific_warehouse_only ?? false,
    page: data.page,
    pageSize: data.pageSize ?? data.page_size ?? 10,
    search: data.search,
    status: data.status,
    sortBy: data.sortBy ?? data.sort_by,
  }
})

export type EmployeeIndexRequestRaw = z.input<typeof EmployeeIndexRequestRawSchema>
export type EmployeeIndexRequestParsed = z.output<typeof EmployeeIndexRequestSchema>

export interface EmployeeIndexRequest {
  role?: string[]
  scope?: WarehouseScope
  warehouses?: string[]
  specificWarehouseOnly?: boolean
  page?: number
  pageSize?: number
  search?: string
  status?: string
  sortBy?: 'name_asc' | 'name_desc' | 'date_asc' | 'date_desc' | 'login_desc'
}