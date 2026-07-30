export type WalletCashInMetadata = {
  userId: string
  amount: number
  referenceId: string
  proofUrl?: string | null
  paymentMethod?: string
  channel?: string
  xenditPaymentId?: string
}

export type QuotationPaymentMetadata = {
  source: 'quotation'
}
