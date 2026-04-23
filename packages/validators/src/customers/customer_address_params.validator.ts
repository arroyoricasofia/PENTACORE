import { z } from 'zod';

export const CustomerAddressRequestParamsSchema = z.object({
    id: z.uuid(),
    address_id: z.uuid(),
})

export type CustomerAddressRequestParams = z.infer<typeof CustomerAddressRequestParamsSchema>