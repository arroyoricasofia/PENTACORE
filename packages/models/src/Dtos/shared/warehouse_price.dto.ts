export interface WarehousePrice {
    variationId: number
    warehouseId: string
    price: number
    warehouse?: {
        id: string
        name: string
        isDefault?: boolean
    }
}