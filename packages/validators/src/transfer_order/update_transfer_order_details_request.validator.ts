import { z } from 'zod';

export const UpdateTransferOrderDetailsRequestSchema = z.object({
    expectedDeliveryDate: z.coerce.date(),
    fromWarehouseId: z.uuid(),
    note: z.string().trim().min(1).optional(),
});

export type UpdateTransferOrderDetailsRequest = z.infer<typeof UpdateTransferOrderDetailsRequestSchema>;
