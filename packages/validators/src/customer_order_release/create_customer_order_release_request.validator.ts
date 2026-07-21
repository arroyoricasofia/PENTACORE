import { z } from 'zod'

export const CreateCustomerOrderReleaseRequestSchema = z.object({
    customerOrderId: z.uuid(),
    warehouseId: z.uuid(),
    checkedBy: z.uuid(),
    items: z.record(z.number().int().positive(), z.number().int().positive()),
})

export type CreateCustomerOrderReleaseRequest = z.infer<typeof CreateCustomerOrderReleaseRequestSchema> & {
    imageFileIds?: string[]
    evidenceFileIds?: string[]
}