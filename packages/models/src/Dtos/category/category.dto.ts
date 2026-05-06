
import { Attribute } from '../attribute/attribute.dto.js'
import { SubCategory } from '../sub-category/sub-category.dto.js'
import { Measurement } from '../../enums/measurement.js'

export interface Category {
    id: number
    name: string
    slug: string
    measurement: Measurement
    path: string | null
    createdAt: string | null
    updatedAt: string | null
    increment: number | null
    attributes: Attribute[] | null
    subCategories: SubCategory[] | null
}