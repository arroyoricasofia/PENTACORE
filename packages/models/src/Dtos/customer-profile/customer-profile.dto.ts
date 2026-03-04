import { DeliveryMethod } from '../../enums/delivery_method.js'

export interface CustomerProfile {
    id: number
    userId: string
    companyName: string | null
    defaultDeliveryMethod: DeliveryMethod | null
    // defaultPaymentMethod: PaymentMethod | null
    createdAt: string | null
    updatedAt: string | null
}
