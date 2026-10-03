import {BudgetingCategory} from "../../enums/budgeting_category.js";
import {BudgetingValueType} from "../../enums/budgeting_value_type.js";
import {BudgetingType} from "../../enums/budgeting_type.js";

export interface Budgeting {
    id: number
    name: string
    amount: number | null
    category: BudgetingCategory
    value: BudgetingValueType
    type: BudgetingType
    minValue: number | null
    maxValue: number | null
    description: string | null
    createdAt?: string | null
    updatedAt?: string | null
}