import {AddressDto} from "../address/address.dto.js";

export interface WarehouseRequest {
    name: string
    is_active: boolean
    address: AddressDto
}