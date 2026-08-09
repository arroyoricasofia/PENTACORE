import factory from '@adonisjs/lucid/factories'
import PaymentApproval from '#models/payment_approval'
import {
  PaymentApprovalStatus,
  PaymentApprovalType,
  PaymentChannel,
  PaymentDestination,
} from '@pentacore/models'

export const PaymentApprovalFactory = factory
  .define(PaymentApproval, ({ faker }) => {
    return {
      targetType: PaymentApprovalType.WALLET_CASH_IN,
      targetId: `target-${faker.string.uuid()}`,
      status: PaymentApprovalStatus.PENDING,
      channel: PaymentChannel.DIRECT_BANK,
      destination: PaymentDestination.BPI,
      requestedByUserId: null,
      amount: faker.number.float({ min: 100, max: 50000, fractionDigits: 2 }),
      paymentMethod: 'BANK_TRANSFER',
      source: 'factory_test',
      xenditPaymentId: null,
      xenditReferenceId: null,
    }
  })
  .state('pending_customer_order', (row) => {
    row.targetType = PaymentApprovalType.CUSTOMER_ORDER_PAYMENT
    row.status = PaymentApprovalStatus.PENDING
  })
  .state('pending_wallet_cash_in', (row) => {
    row.targetType = PaymentApprovalType.WALLET_CASH_IN
    row.status = PaymentApprovalStatus.PENDING
  })
  .state('approved', (row) => {
    row.status = PaymentApprovalStatus.APPROVED
  })
  .state('rejected', (row) => {
    row.status = PaymentApprovalStatus.REJECTED
  })
  .build()
