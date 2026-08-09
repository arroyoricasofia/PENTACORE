import { PaymentChannel, PaymentMethodType } from '@pentacore/models'

/**
 * Maps a PaymentChannel (or channel string) to the corresponding PaymentMethodType.
 *
 * - Instapay / PESONet  → BANK (online bank transfer)
 * - Direct bank-to-bank → DIRECT_BANK (direct BDO or BPI deposit)
 * - Cheque              → CHEQUE
 */
export function resolvePaymentMethodFromChannel(
  channel?: PaymentChannel | string | null
): PaymentMethodType {
  switch (channel) {
    case PaymentChannel.INSTAPAY:
    case PaymentChannel.PESONET:
    case 'INSTAPAY':
    case 'PESONET':
    case 'Instapay':
    case 'PESONet':
      return PaymentMethodType.BANK_TRANSFER
    case PaymentChannel.CHEQUE:
    case 'CHEQUE':
    case 'Cheque':
      return PaymentMethodType.CHEQUE
    case PaymentChannel.DIRECT_BANK:
    case 'DIRECT_BANK':
    case 'Direct bank-to-bank':
    default:
      return PaymentMethodType.DIRECT_BANK
  }
}
