import {AttributeValue} from "../shared/attribute_value";

export interface ProductImageCreateRequest {
    imageName: string
    isDefault: boolean
    order: number
    attributes: AttributeValue[]
}