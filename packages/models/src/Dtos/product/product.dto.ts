import { Measurement } from '../../enums/measurement.js'
import { ProductType } from '../../enums/product_type.js'
import type { SubCategory } from '../sub-category/sub-category.dto.js'
import type { Category } from '../category/category.dto.js'
import type { Variation } from '../variation/variation.dto.js'
import type { ReturnPolicy } from '../return-policy/return-policy.dto.js'
import type { FileDto } from '../shared/file.dto.js'

export interface Product {
    id: number
    categoryId: number | null
    subCategoryId: number | null
    slug: string
    type: ProductType
    name: string
    description: string | null
    measurement: Measurement | null
    associatedVariationId: number | null
    thumbnailFileId: string | null
    returnPolicyId: number | null
    increment: number | null
    defaultVariationId: number | null
    createdAt: string | null
    updatedAt: string | null
    variationsCount: number | null
    activeVariations: number | null
    hasUnpricedVariations?: boolean | null
    unpricedVariationsCount?: number | null
    isActive: boolean | null
    category: Category | null
    subCategory: SubCategory | null
    returnPolicy: ReturnPolicy | null
    defaultVariation: Variation | null
    associatedVariation: Variation | null
    variations: Variation[] | null
    images: FileDto[] | null
    thumbnail: FileDto | null
}