import { ReturnPolicy } from '../return-policy/return-policy.dto.js'
import { Attribute } from '../attribute/attribute.dto.js'
import { SubCategory } from '../sub-category/sub-category.dto.js'
import { Measurement } from '../../enums/measurement.js'

export interface Category {
    id: number
    name: string
    slug: string
    measurement: Measurement
    path: string | null
    returnPolicyId: number | null
    createdAt: string | null
    updatedAt: string | null
    returnPolicy: ReturnPolicy | null
    attributes: Attribute[] | null
    subCategories: SubCategory[] | null
}