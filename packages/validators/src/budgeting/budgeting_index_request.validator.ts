import { z } from 'zod'
import {DateRangeRequestSchema} from "../shared/date_range_request.validator.js";
import {BudgetingCategory, BudgetingValueType, BudgetingType} from "@pentacore/models";

export const BudgetingIndexRequestRawSchema = z.object({
    page: z.coerce.number().int().positive().default(1),
    categories: z.enum(BudgetingCategory).array().optional(),
    type: z.enum(BudgetingType).optional(),
    value_type: z.enum(BudgetingValueType).optional(),
    date: DateRangeRequestSchema.optional()
})

export const BudgetingIndexRequestSchema = BudgetingIndexRequestRawSchema.transform((data) => ({
    page: data.page,
    categories: data.categories,
    type: data.type,
    valueType: data.value_type,
    date: data.date
}))

export type BudgetingIndexRequestRaw = z.input<typeof BudgetingIndexRequestRawSchema>

export type BudgetingIndexRequest = z.infer<typeof BudgetingIndexRequestSchema>