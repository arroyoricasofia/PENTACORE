import { z } from 'zod';
import {InventoryOrderStatus, InventoryOrderType} from "@pentacore/models";

export const InventoryOrderIndexRequestSchema = z.object({
    page: z.coerce.number().positive().default(1),
    type: z.enum(InventoryOrderType).optional(),
    status: z.enum(InventoryOrderStatus).optional(),
    warehouse_id: z.string().optional(),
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
).transform((data) => ({
    page: data.page,
    type: data.type,
    status: data.status,
    warehouseId: data.warehouse_id,
    fromDate: data.from,
    toDate: data.to,
}))

export type InventoryOrderIndexRequest = z.infer<typeof InventoryOrderIndexRequestSchema>;