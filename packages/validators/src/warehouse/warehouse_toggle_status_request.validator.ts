import { z } from 'zod'

export const IdSchema = z.object({
    id: z.string().min(1, 'ID is required'),

})