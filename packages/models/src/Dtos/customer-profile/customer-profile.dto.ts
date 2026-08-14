import { DeliveryMethod } from '../../enums/delivery_method.js'
import { PaymentMethod } from '../../enums/payment_method.js'
import { Address } from '../address/address.dto.js'
import { User } from '../user/user.dto.js'

export interface CustomerProfile {
    id: number
    userId: string
    xenditCustomerId: string | null
    companyName: string | null
    defaultDeliveryMethod: DeliveryMethod | null
    defaultPaymentMethod: PaymentMethod | null
    defaultShippingAddressId: string | null
    defaultBillingAddressId: string | null
    walletBalance: number
    discount?: number
    note?: string | null
    noteUpdatedBy?: string | null
    noteUpdatedAt?: string | null
    shippingAddress: Address | null
    billingAddress: Address | null
    createdAt: string | null
    updatedAt: string | null
    noteAuthor?: User | null
}
