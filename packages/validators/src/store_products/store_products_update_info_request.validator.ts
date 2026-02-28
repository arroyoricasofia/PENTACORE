import { z } from 'zod'

export const ProductDescriptionCreateRequest = z.object({

})

export type ProductCreateRequest = z.infer<typeof ProductDescriptionCreateRequest>
