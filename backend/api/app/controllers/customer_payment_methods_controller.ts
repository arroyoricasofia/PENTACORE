import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import CustomerPolicy from '#policies/customer_policy'
import UnifiedPolicy from '#policies/unified_policy'
import { PermissionAction } from '@pentacore/models'
import CustomerPaymentMethodsService from '#services/customer_payment_methods_service'
import {
  AuthCustomerPaymentMethodSchema,
  CreateCustomerPaymentMethodSchema,
} from '@pentacore/validators'

@inject()
export default class CustomerPaymentMethodsController {
  constructor(protected paymentMethods: CustomerPaymentMethodsService) {}

  async index({ auth, bouncer, response }: HttpContext) {
    const user = auth.use('web').getUserOrFail()
    await bouncer.with(CustomerPolicy).authorize('access')
    const data = await this.paymentMethods.index(user.id)
    return response.ok({ data })
  }

  async showCustomerMethods({ params, bouncer, response }: HttpContext) {
    const hasPermission =
      (await bouncer.with(UnifiedPolicy).allows('action', PermissionAction.CUSTOMER_READ)) ||
      (await bouncer.with(UnifiedPolicy).allows('action', PermissionAction.REFUND_READ)) ||
      (await bouncer.with(UnifiedPolicy).allows('action', PermissionAction.REFUND_APPROVE))

    if (!hasPermission) {
      return response.forbidden({ message: 'Unauthorized to view customer payment methods' })
    }

    const data = await this.paymentMethods.index(params.id)
    return response.ok({ data })
  }

  async store({ auth, bouncer, request, response }: HttpContext) {
    const user = auth.use('web').getUserOrFail()
    await bouncer.with(CustomerPolicy).authorize('access')

    const validateRequest = CreateCustomerPaymentMethodSchema.safeParse(request.body())
    if (!validateRequest.success) {
      return response.badRequest({
        message: 'Invalid payment method request',
        errors: validateRequest.error.issues,
      })
    }

    const data = await this.paymentMethods.create(user, validateRequest.data)
    return response.created({ data, message: 'Payment method linking started' })
  }

  async auth({ auth, bouncer, request, response }: HttpContext) {
    const user = auth.use('web').getUserOrFail()
    await bouncer.with(CustomerPolicy).authorize('access')

    const id = Number(request.param('id'))
    const validateRequest = AuthCustomerPaymentMethodSchema.safeParse(request.body())
    if (!Number.isFinite(id) || !validateRequest.success) {
      return response.badRequest({ message: 'Invalid payment method authorization request' })
    }

    const data = await this.paymentMethods.auth(user.id, id, validateRequest.data)
    return response.ok({ data, message: 'Payment method authorization submitted' })
  }

  async destroy({ auth, bouncer, request, response }: HttpContext) {
    const user = auth.use('web').getUserOrFail()
    await bouncer.with(CustomerPolicy).authorize('access')

    const id = Number(request.param('id'))
    if (!Number.isFinite(id)) {
      return response.badRequest({ message: 'Invalid payment method ID' })
    }

    await this.paymentMethods.expire(user.id, id)
    return response.noContent()
  }

  async setDefault({ auth, bouncer, request, response }: HttpContext) {
    const user = auth.use('web').getUserOrFail()
    await bouncer.with(CustomerPolicy).authorize('access')

    const id = Number(request.param('id'))
    if (!Number.isFinite(id)) {
      return response.badRequest({ message: 'Invalid payment method ID' })
    }

    const data = await this.paymentMethods.setDefault(user.id, id)
    return response.ok({ data, message: 'Default payment method updated' })
  }
}
