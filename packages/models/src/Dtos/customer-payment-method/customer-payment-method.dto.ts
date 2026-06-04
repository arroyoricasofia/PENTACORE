import { PaymentMethodType } from '../../enums/payment_method_type.js'

export interface CustomerPaymentMethodDto {
  id: number
  userId: string
  xenditCustomerId: string
  xenditPaymentMethodId: string
  type: PaymentMethodType
  channelCode: string | null
  displayName: string
  maskedAccount: string | null
  status: string
  isDefault: boolean
  actions: Array<Record<string, unknown>> | null
  activatedAt: string | null
  createdAt: string
  updatedAt: string
}
