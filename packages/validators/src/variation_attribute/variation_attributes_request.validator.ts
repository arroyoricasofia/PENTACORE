import { z } from 'zod'
import {Measurement} from "@pentacore/models";

export const AttributeCreateRequestSchema = z.object({
    attributes: z.record(z.string(), z.array(z.string()).min(1)),
    measurement: z.enum(Measurement),
})

export type AttributeCreateRequest = z.infer<typeof AttributeCreateRequestSchema>
