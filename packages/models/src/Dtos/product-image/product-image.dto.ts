import type { Product } from '../product/product.dto.js'

export interface ProductImage {
    id: number
    productId: number
    imageUrl: string
    order: number
    createdAt: string | null
    updatedAt: string | null
    product: Product | null
}