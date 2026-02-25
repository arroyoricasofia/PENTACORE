import {
  VariationAttributesDictionary
} from "../variation_attribute/variation_attributes_request.dto.js";


export interface CategoryStoreRequest {
  name: string
  parentCategory?: number | null
  returnPolicyId?: number | null
  returnPolicy?: string | null
  variationAttributes?: VariationAttributesDictionary | null
}