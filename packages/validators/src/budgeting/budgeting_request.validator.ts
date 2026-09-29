import { z } from 'zod';
import {BudgetingType, BudgetingCategory, BudgetingValueType} from "@pentacore/models";

const coercedNumber = z.union([z.string(), z.number()]).transform((val) => Number(val));
const BaseBudgetingSchema = z.object({
    name: z.string(),
    type: z.enum(BudgetingType),
    category: z.enum(BudgetingCategory),
    description: z.string().nullish(),
});

export const BudgetingRequestSchema = z.discriminatedUnion('valueType', [
    BaseBudgetingSchema.extend({
        valueType: z.literal(BudgetingValueType.FIXED),
        amount: coercedNumber,
    }).refine(
        (data) => {
            if (data.type === BudgetingType.EXPENSE) {
                return data.amount <= 0;
            }
            if (data.type === BudgetingType.INCOME) {
                return data.amount >= 0;
            }
            return true;
        },
        { message: "Expense amounts must be negative or zero, income amounts must be positive or zero" }
    ),

    BaseBudgetingSchema.extend({
        valueType: z.literal(BudgetingValueType.RANGE),
        min_amount: coercedNumber,
        max_amount: coercedNumber,
    }).refine(
        (data) => {
            if (data.type === BudgetingType.EXPENSE) {
                return data.min_amount >= data.max_amount;
            }
            if (data.type === BudgetingType.INCOME) {
                return data.min_amount <= data.max_amount;
            }
            return true;
        },
        { message: "Minimum range must not exceed maximum range" }
    ).refine(
        (data) => {
            if (data.type === BudgetingType.EXPENSE) {
                return data.min_amount <= 0 && data.max_amount <= 0;
            }
            if (data.type === BudgetingType.INCOME) {
                return data.min_amount >= 0 && data.max_amount >= 0;
            }
            return true;
        },
        { message: "Expense values must be negative or zero, income values must be positive or zero" }
    ),
])

export type BudgetingRequest = z.infer<typeof BudgetingRequestSchema>;