import type { Category } from '../category/category.dto.js'
import type { Attribute } from '../attribute/attribute.dto.js'

export interface SubCategory {
    id: number
    categoryId: number | null
    name: string
    slug: string
    createdAt: string | null
    updatedAt: string | null
    category: Category | null
    attributes: Attribute[] | null
}