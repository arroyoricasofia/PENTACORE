import { z } from 'zod'

export const CouponsIndexSchema = z.object({

})

export type CouponsIndex = z.infer<typeof CouponsIndexSchema>