import {AttributeValue} from "../shared/attribute_value";

export interface VariationUpdateRequest {
    attributes: AttributeValue[]
    price: number;
    available: boolean;
}