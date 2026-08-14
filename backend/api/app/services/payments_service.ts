import logger from '@adonisjs/core/services/logger'
import xenditClient from '#services/xendit_service'
import type User from '#models/user'
import type { PatchCustomer } from 'xendit-node/customer/models/index.js'
import type {
  PaymentMethodParameters,
  PaymentRequestCurrency,
  PaymentRequestParameters,
} from 'xendit-node/payment_request/models/index.js'
import type { CreateRefundReasonEnum } from 'xendit-node/refund/models/index.js'
import { type CreatePaymentRequestOptions, type CreateRefundRequest } from '@pentacore/validators'
import AuditService from '#services/audit_service'
import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
const paymentLogger = () => logger.use('payments')

@inject()
export class PaymentsService {
  constructor(protected audit: AuditService) {}
  async createCustomer(customer: User, actor?: User, ctx?: HttpContext) {
    paymentLogger().info({ userId: customer.id }, 'Creating new xendit customer profile')
    const { Customer } = xenditClient

    const customerData = {
      referenceId: customer.id,
      type: 'INDIVIDUAL' as const,
      email: customer.email,
      individualDetail: {
        givenNames: customer.firstName,
        surname: customer.lastName,
      },
    }

    paymentLogger().info({ request: customerData }, 'Xendit Create Customer Payload')

    try {
      const result = await Customer.createCustomer({
        idempotencyKey: `customer-${customer.id}`,
        data: customerData,
      })

      paymentLogger().info({ response: result }, 'Xendit Create Customer Success Response')

      if (actor) {
        await this.audit.log(actor, {
          event: 'payment.customer_created',
          auditableType: 'XenditCustomer',
          auditableId: result.id,
          newValues: result as unknown as Record<string, unknown>,
          ctx,
        })
      }

      return result
    } catch (error) {
      paymentLogger().error(error, 'Xendit Customer Profile creation failed')
      throw error
    }
  }

  async updateCustomer(id: string, request: PatchCustomer) {
    paymentLogger().info({ xenditCustomerId: id }, 'Updating xendit customer profile')
    const { Customer } = xenditClient

    await Customer.updateCustomer({
      id,
      data: {
        phoneNumber: request.phoneNumber,
      },
    })
  }

  async createPaymentRequest(
    options: CreatePaymentRequestOptions,
    actor?: User,
    ctx?: HttpContext
  ) {
    const {
      referenceId,
      amount,
      paymentMethod,
      paymentMethodId,
      customerId,
      description,
      metadata,
      items,
      currency = 'PHP',
    } = options

    paymentLogger().info(
      {
        referenceId,
        amount,
        currency,
        paymentMethodType: paymentMethod?.type,
        paymentMethodId,
        paymentMethod,
        metadata,
        hasCustomerId: Boolean(customerId),
        hasItems: Boolean(items?.length),
      },
      'Creating Xendit payment request'
    )

    const { PaymentRequest } = xenditClient

    const paymentRequestData: PaymentRequestParameters = {
      referenceId,
      amount,
      currency: currency as unknown as PaymentRequestCurrency,
      ...(customerId ? { customerId } : {}),
      ...(description ? { description } : {}),
      ...(metadata ? { metadata } : {}),
      ...(items?.length ? { items } : {}),
      ...(paymentMethod ? { paymentMethod: paymentMethod as PaymentMethodParameters } : {}),
      ...(paymentMethodId ? { paymentMethodId } : {}),
    }

    paymentLogger().info({ request: paymentRequestData }, 'Xendit Payment Request Payload')

    try {
      const result = await PaymentRequest.createPaymentRequest({
        data: paymentRequestData,
      })

      paymentLogger().info({ response: result }, 'Xendit Payment Request Success Response')

      if (actor) {
        await this.audit.log(actor, {
          event: 'payment.request_created',
          auditableType: 'XenditPaymentRequest',
          auditableId: result.id,
          newValues: result as unknown as Record<string, unknown>,
          ctx,
        })
      }

      return result
    } catch (error: any) {
      const xenditError = error.response?.data || error.rawResponse || error
      const message =
        xenditError.message || xenditError.errorMessage || error.message || 'Unknown error'
      const code = xenditError.error_code || xenditError.errorCode || 'UNKNOWN_CODE'

      paymentLogger().error(
        {
          referenceId,
          xenditError,
          errorCode: code,
          errorMessage: message,
        },
        `Xendit Payment Request failed: [${code}] ${message}`
      )
      throw error
    }
  }

  // Create refund using Xendit API
  async createRefund(request: CreateRefundRequest, actor?: User, ctx?: HttpContext) {
    const { Refund } = xenditClient

    const refundData = {
      paymentRequestId: request.paymentRequestId,
      referenceId: request.referenceId,
      currency: 'PHP' as const,
      amount: request.amount,
      reason: request.reason as CreateRefundReasonEnum | undefined,
      metadata: request.metadata,
    }

    paymentLogger().info({ request: refundData }, 'Xendit Create Refund Payload')

    let result: Awaited<ReturnType<typeof Refund.createRefund>>
    try {
      result = await Refund.createRefund({
        idempotencyKey: request.referenceId,
        data: refundData,
      })
    } catch (error: any) {
      const xenditError = error.rawResponse ?? error.response?.data ?? error
      paymentLogger().error(
        {
          referenceId: request.referenceId,
          paymentRequestId: request.paymentRequestId,
          refundData,
          xenditError,
          statusCode: error.status ?? error.statusCode ?? 'unknown',
          errorCode: xenditError?.error_code ?? xenditError?.errorCode ?? 'unknown',
          errorMessage: xenditError?.message ?? xenditError?.errorMessage ?? error.message,
        },
        'Xendit Create Refund failed'
      )
      throw error
    }

    paymentLogger().info({ response: result }, 'Xendit Create Refund Success Response')

    if (actor) {
      await this.audit.log(actor, {
        event: 'payment.refund_created',
        auditableType: 'XenditRefund',
        auditableId: result.id,
        newValues: result as unknown as Record<string, unknown>,
        ctx,
      })
    }

    return result
  }

  async getPaymentRequest(paymentRequestId: string) {
    const { PaymentRequest } = xenditClient
    try {
      const result = await PaymentRequest.getPaymentRequestByID({
        paymentRequestId: paymentRequestId,
      })
      return result
    } catch (error) {
      paymentLogger().error(
        { error, paymentRequestId },
        'Failed to fetch payment request from Xendit'
      )
      return null
    }
  }
}
