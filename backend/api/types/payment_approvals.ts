import type { PaymentChannel, PaymentDestination, PaymentMethodType } from '@pentacore/models'

export type WalletCashInMetadata = {
  userId: string
  amount: number
  referenceId: string
  proofUrl?: string | null
  paymentMethod?: PaymentMethodType | string
  channel?: PaymentChannel | string
  destination?: PaymentDestination | string
  xenditPaymentId?: string
}

export type QuotationPaymentMetadata = {
  source: 'quotation'
}
