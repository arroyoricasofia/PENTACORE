import { z } from 'zod'
import {Measurement} from "@pentacore/models";

export const AttributeCreateRequestSchema = z.object({
    attributes: z.record(z.string(), z.array(z.string()).min(1)),
    measurement: z.union([
        z.nativeEnum(Measurement),
        z.literal("").transform(() => Measurement.NONE),
        z.null().transform(() => Measurement.NONE),
    ]).optional().default(Measurement.NONE),
})

export type AttributeCreateRequest = z.infer<typeof AttributeCreateRequestSchema>
