import type { Variation } from '../variation/variation.dto.js'
import type { User } from '../user/user.dto.js'

export interface CartItem {
    id: number
    variationId: number
    userId: string
    quantity: number
    checked: boolean
    createdAt: string | null
    updatedAt: string | null
    variation: Variation | null
    customer: User | null
}
