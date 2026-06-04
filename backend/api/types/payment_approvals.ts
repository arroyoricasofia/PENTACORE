export type WalletCashInMetadata = {
  userId: string
  amount: number
  referenceId: string
  paymentMethod?: string
  channel?: string
  xenditPaymentId?: string
}

export type QuotationPaymentMetadata = {
  source: 'quotation'
}
