import {AttributeValue} from "../shared/attribute_value";
import {WarehouseVariationConfigRequest} from "../shared/warehouse_variation_config.request.dto";

export interface VariationCreateRequest {
    attributes: AttributeValue[]
    price: number;
    available: boolean;
    warehouseConfig: WarehouseVariationConfigRequest[]
}