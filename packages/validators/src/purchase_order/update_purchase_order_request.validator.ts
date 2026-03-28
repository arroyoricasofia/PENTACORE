import { z } from 'zod';

export const UpdatePurchaseOrderRequestSchema = z.object({
    expectedDeliveryDate: z.coerce.date(),
    name: z.string().trim().min(1),
    note: z.string().trim().min(1).optional(),
});

export type UpdatePurchaseOrderRequest = z.infer<typeof UpdatePurchaseOrderRequestSchema>;
