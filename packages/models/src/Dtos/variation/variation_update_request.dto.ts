import {AttributeValue} from "../shared/attribute_value.js";

export interface VariationUpdateRequest {
    attributes: AttributeValue[]
    price: number;
    available: boolean;
}