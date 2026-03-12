import {InventoryStatus} from "../../enums/inventory_status";


export interface InventoryIndexResponse {
    productName: string
    variation: string
    category: string
    sku: string
    quantity: number
    status: InventoryStatus
}