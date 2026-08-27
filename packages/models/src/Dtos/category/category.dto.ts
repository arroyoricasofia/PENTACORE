
import { Attribute } from '../attribute/attribute.dto.js'
import { SubCategory } from '../sub-category/sub-category.dto.js'
import { Measurement } from '../../enums/measurement.js'
import { ItemClass } from '../../enums/item_class.js'

export interface Category {
    id: number
    name: string
    slug: string
    measurement: Measurement
    itemClass: ItemClass
    path: string | null
    createdAt: string | null
    updatedAt: string | null
    increment: number | null
    attributes: Attribute[] | null
    subCategories: SubCategory[] | null
}