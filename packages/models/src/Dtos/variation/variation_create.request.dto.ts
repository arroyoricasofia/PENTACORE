import {AttributeValue} from "../shared/attribute_value.js";
import {WarehouseVariationConfigRequest} from "../shared/warehouse_variation_config.request.dto.js";

export interface VariationCreateRequest {
    attributes: AttributeValue[]
    price: number;
    available: boolean;
    warehouseConfig: WarehouseVariationConfigRequest[]
}