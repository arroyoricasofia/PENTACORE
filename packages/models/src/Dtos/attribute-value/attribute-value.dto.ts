import type { Attribute } from '../attribute/attribute.dto.js'

export interface AttributeValue {
    id: number
    attributeId: number
    value: string
    createdAt: string | null
    updatedAt: string | null
    attribute: Attribute | null
}