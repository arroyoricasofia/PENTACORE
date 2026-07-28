import { z } from 'zod'

export const InventoryUpdateThresholdRequestSchema = z.object({
    criticalLevel: z.coerce.number().min(0),
    lowStockLevel: z.coerce.number().min(0),
    bufferStock: z.coerce.number().min(0).optional().default(0),
}).refine(
    (data) => data.lowStockLevel >= data.criticalLevel,
    {
        message: 'Low stock level cannot be lower than critical level',
        path: ['lowStockLevel']
    }
)


export type InventoryUpdateThresholdRequest = z.infer<typeof InventoryUpdateThresholdRequestSchema>
