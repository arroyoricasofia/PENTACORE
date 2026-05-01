import {AttributeValueAction} from "../../enums/attribute_value_action.js";


type AttributeUpdate = {
    value: string;
    action: AttributeValueAction.UPDATE;
    updatedValue: string;
};

type AttributeOther = {
    value: string;
    action: Exclude<AttributeValueAction, AttributeValueAction.UPDATE>;
    updatedValue?: never;
};

type AttributeChange = AttributeUpdate | AttributeOther;

export interface VariationAttributesUpdateRequest {
    attributes: {
        [attributeName: string]: AttributeChange[];
    };
}