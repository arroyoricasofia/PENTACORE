import logger from '@adonisjs/core/services/logger'
import xenditClient from '#services/xendit_service'
import type User from '#models/user'
import type { PatchCustomer } from 'xendit-node/customer/models/index.js'
import type { PaymentMethodParameters } from 'xendit-node/payment_request/models/index.js'
import type { CreateRefundReasonEnum } from 'xendit-node/refund/models/index.js'
import { type CreatePaymentRequestOptions, type CreateRefundRequest } from '@pentacore/validators'

export class PaymentsService {
  async createCustomer(customer: User) {
    logger.info('Creating new xendit customer profile', { userId: customer.id })
    const { Customer } = xenditClient

    try {
      return await Customer.createCustomer({
        idempotencyKey: `customer-${customer.id}`,
        data: {
          referenceId: customer.id,
          type: 'INDIVIDUAL',
          email: customer.email,
          individualDetail: {
            givenNames: customer.firstName,
            surname: customer.lastName,
          },
        },
      })
    } catch (error) {
      logger.error('Xendit Customer Profile creation failed', error)
      throw error
    }
  }

  async updateCustomer(id: string, request: PatchCustomer) {
    logger.info('Updating xendit customer profile', { xenditCustomerId: id })
    const { Customer } = xenditClient

    await Customer.updateCustomer({
      id,
      data: {
        phoneNumber: request.phoneNumber,
      },
    })
  }

  async createPaymentRequest(options: CreatePaymentRequestOptions) {
    const {
      referenceId,
      amount,
      paymentMethod,
      customerId,
      description,
      metadata,
      items,
      currency = 'PHP',
    } = options

    logger.info('Creating Xendit payment request', {
      referenceId,
      amount,
      currency,
      paymentMethodType: paymentMethod.type,
      hasCustomerId: Boolean(customerId),
      hasItems: Boolean(items?.length),
    })

    const { PaymentRequest } = xenditClient

    const result = await PaymentRequest.createPaymentRequest({
      data: {
        referenceId,
        amount,
        currency,
        ...(customerId ? { customerId } : {}),
        ...(description ? { description } : {}),
        ...(metadata ? { metadata } : {}),
        ...(items?.length ? { items } : {}),
        paymentMethod: paymentMethod as PaymentMethodParameters,
      },
    })

    logger.info('Xendit payment request created successfully', {
      referenceId,
      xenditPaymentRequestId: result.id,
      status: result.status,
    })

    return result
  }

  async createRefund(request: CreateRefundRequest) {
    const { Refund } = xenditClient

    return await Refund.createRefund({
      idempotencyKey: request.referenceId,
      data: {
        paymentRequestId: request.paymentRequestId,
        referenceId: request.referenceId,
        currency: 'PHP',
        amount: request.amount,
        reason: request.reason as CreateRefundReasonEnum | undefined,
        metadata: request.metadata,
      },
    })
  }
}
