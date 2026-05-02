export type WalletCashInMetadata = {
  userId: string
  amount: number
  referenceId: string
  paymentMethod?: string
  channel?: string
}

export type QuotationPaymentMetadata = {
  source: 'quotation'
}
