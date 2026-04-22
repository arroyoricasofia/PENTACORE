import { z } from 'zod'

export const WarehouseIndexParamsSchema = z.object({
    page:  z.coerce.number().positive().optional(),
    pageSize: z.coerce.number().positive().optional(),
    query:  z .string().optional( ),
    status:  z .enum(['active', 'inactive']).array().optional( ),
    managedBy: z.string().uuid().optional(),
    location: z.string().optional(),
    cityMunicipality: z.string().optional(),
    withAddress: z.coerce.boolean().optional(),
    ordersInMin: z.coerce.number().optional(),
    ordersInMax: z.coerce.number().optional(),
    ordersOutMin: z.coerce.number().optional(),
    ordersOutMax: z.coerce.number().optional(),
})
export type WarehouseIndexParams = z.infer<typeof WarehouseIndexParamsSchema>