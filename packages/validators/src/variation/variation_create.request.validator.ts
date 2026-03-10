import { z } from 'zod'

export const VariationCreateRequestSchema = z.number().positive().array()

export type VariationCreateRequest = z.infer<typeof VariationCreateRequestSchema>
