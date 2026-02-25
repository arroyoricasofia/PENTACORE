import { z } from 'zod'

export const AttributeValueSchema = z.record(z.number(), z.number())

export type AttributeValue = z.infer<typeof AttributeValueSchema>
