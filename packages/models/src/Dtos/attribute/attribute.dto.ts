import { Measurement } from '../../enums/measurement.js'
import type { Category } from '../category/category.dto.js'
import type { AttributeValue } from '../attribute-value/attribute-value.dto.js'

export interface Attribute {
    id: number
    name: string
    categoryId: number
    measurement: Measurement
    createdAt: string | null
    updatedAt: string | null
    category: Category | null
    values: AttributeValue[] | null
}