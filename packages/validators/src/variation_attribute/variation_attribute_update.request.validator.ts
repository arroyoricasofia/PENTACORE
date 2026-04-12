import { z } from 'zod'
import {
    VariationAttributesUpdateRequestSchema
} from "../variation_attribute_values/variation_attribute_values_update.request.validator.js";
import {Measurement} from "@pentacore/models";

export  const VariationAttributeUpdateRequestSchema = z.object({
    name: z.string().optional().nullable(),
    measurement: z.nativeEnum(Measurement).nullable().transform(val => val === null ? Measurement.NONE : val).optional(),
    attributeValues: VariationAttributesUpdateRequestSchema.array().optional().nullable(),
})

export type VariationAttributeUpdateRequest = z.infer<typeof VariationAttributeUpdateRequestSchema>
