import { z } from 'zod';
import {InventoryOrderStatus, InventoryOrderType} from "@pentacore/models";

export const InventoryOrderIndexRequestRawSchema = z.object({
    page: z.coerce.number().positive().default(1),
    page_size: z.coerce.number().positive().default(20),
    type: z.enum(InventoryOrderType).optional(),
    status: z.enum(InventoryOrderStatus).optional(),
    warehouse_id: z.string().optional(),
    name: z.string().optional(),
    from: z.coerce.date().optional(),
    to: z.coerce.date().optional(),
}).refine(
    (data) => {
        if (data.from && data.to) {
            return data.from <= data.to;
        }
        return true; // if one of the dates is not provided, we consider it valid
    },
    {
        message: 'fromDate must be before toDate',
    }
)

export const InventoryOrderIndexRequestSchema = InventoryOrderIndexRequestRawSchema.transform((data) => ({
    page: data.page,
    pageSize: data.page_size,
    type: data.type,
    status: data.status,
    warehouseId: data.warehouse_id,
    name: data.name,
    from: data.from,
    to: data.to,
}))

export type InventoryOrderIndexRequestRaw = z.input<typeof InventoryOrderIndexRequestRawSchema>

export type InventoryOrderIndexRequest = z.infer<typeof InventoryOrderIndexRequestSchema>;