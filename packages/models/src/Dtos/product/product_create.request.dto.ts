import {ProductImageCreateRequest} from "../product_image/product_image_create.request.dto.js";
import {VariationCreateRequest} from "../variation/variation_create.request.dto.js";


export interface ProductCreateRequest {
    name: string
    categoryId: number
    description: string
    variations: VariationCreateRequest
    imageConfigs: ProductImageCreateRequest[]
}