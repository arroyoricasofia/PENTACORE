import { z } from 'zod'

export const CreateCustomerOrderReleaseRequestSchema = z.object({
    customerOrderId: z.uuid(),
    warehouseId: z.uuid(),
    checkedBy: z.uuid(),
    items: z.record(z.number().int().positive(), z.number().int().positive()),
    courier: z.string().trim().max(255).optional().nullable(),
    plateNumber: z.string().trim().max(100).optional().nullable(),
    plate: z.string().trim().max(100).optional().nullable(),
})

export type CreateCustomerOrderReleaseRequest = z.infer<typeof CreateCustomerOrderReleaseRequestSchema> & {
    imageFileIds?: string[]
    evidenceFileIds?: string[]
}