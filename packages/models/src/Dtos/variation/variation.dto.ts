import type { AttributeValue } from '../attribute-value/attribute-value.dto.js'
import type { Product } from '../product/product.dto.js'
import type { WarehouseStock } from '../warehouse/warehouse-stock.dto.js'
import type { StockMovement } from '../stock-movement/stock-movement.dto.js'
import { InventoryOrderItem } from "../inventory-order/inventory-order-item.dto.js";
import type { FileDto } from '../shared/file.dto.js'
import {WarehousePrice} from "../shared/warehouse_price.dto.js";

export interface Variation {
    id: number
    productId: number
    name: string | null
    sku: string
    isAvailable: boolean | null
    srp: number | null
    buyingPrice: number | null
    imageId: string | null
    forReview: boolean | null
    totalStock?: number
    status?: 'Active' | 'Inactive'
    createdAt: string | null
    updatedAt: string | null
    product: Product | null
    image: FileDto | null
    attributeValues: AttributeValue[] | null
    stocks: WarehouseStock[] | null
    maxStockQuantity?: number
    movements: StockMovement[] | null
    inventoryOrderItems: InventoryOrderItem[] | null
    prices: WarehousePrice[] | null
}