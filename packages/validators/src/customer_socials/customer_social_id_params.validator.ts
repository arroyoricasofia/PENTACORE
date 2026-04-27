import { z } from 'zod'

export const CustomerSocialIdParamsSchema = z.object({
  id: z.coerce.number().positive(),
})


