import { z } from 'zod'

export const CustomerReturnCreateRequestSchema = z.object({

})

export type CustomerReturnCreateRequest = z.infer<typeof CustomerReturnCreateRequestSchema>