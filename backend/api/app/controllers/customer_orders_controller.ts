import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import { CustomerOrdersService } from '#services/customer_orders_service'
import {
  CustomerOrderIndexRequestSchema,
  CustomerOrderCreateRequestSchema,
  CustomerOrderUpdateRequestSchema,
} from '@pentacore/validators'
import { UserType } from '@pentacore/models'
import logger from '@adonisjs/core/services/logger'

@inject()
export default class CustomerOrdersController {
  constructor(protected customerOrders: CustomerOrdersService) {}

  async index({ request, response, auth }: HttpContext) {
    logger.info('>>> CUSTOMER_ORDERS_INDEX_CALLED')
    logger.info({ qs: request.qs() }, 'Received request to list customer orders')
    const validateRequest = CustomerOrderIndexRequestSchema.safeParse(request.qs())

    if (!validateRequest.success) {
      logger.error('Invalid customer order index request params:', validateRequest.error)
      return response.badRequest(validateRequest.error)
    }

    const user = auth.user!
    const filters = validateRequest.data

    logger.info(
      { userType: user.userType, userId: user.id },
      'Processing order list request for user'
    )

    // Security: Only Customers are restricted to their own orders.
    // Admins and Employees can see all orders.
    if (user.userType === UserType.CUSTOMER || user.userType === UserType.GUEST_CUSTOMER) {
      filters.userId = user.id
    } else {
      // If the user is staff, ensure that any "userId" sent from the frontend
      // (e.g. from an accidental filter or stale state) is removed unless
      // they explicitly searched for it (handled by the search logic).
      if (typeof filters.userId !== 'undefined' && filters.userId === user.id) {
        delete filters.userId
      }
    }

    logger.info(
      { filters, userType: user.userType, userId: user.id },
      '>>> FINAL FILTERS being sent to customerOrders.index'
    )

    const orders = await this.customerOrders.index(filters)
    return response.ok(orders)
  }

  async store({ request, response, auth }: HttpContext) {
    logger.info('>>> CUSTOMER_ORDERS_STORE_CALLED')
    logger.info('Received request to create customer order')
    const validateRequest = CustomerOrderCreateRequestSchema.safeParse(request.body())

    if (!validateRequest.success) {
      logger.error(`Invalid customer order create payload ${validateRequest.error}`)
      return response.badRequest(validateRequest.error)
    }

    const userId = auth?.user?.id

    try {
      const order = await this.customerOrders.store(validateRequest.data, userId)
      return response.created({ data: order, message: 'Order created successfully' })
    } catch (error: any) {
      logger.error('Failed to create customer order', error)
      return response.internalServerError({ message: error.message || 'Failed to create order' })
    }
  }

  async show({ request, response, auth }: HttpContext) {
    const orderId = request.param('id')
    logger.info('>>> CUSTOMER_ORDERS_SHOW_CALLED')
    logger.info({ orderId }, 'Received request to show customer order details')

    const user = auth.user!
    const userId = user.userType !== UserType.EMPLOYEE ? user.id : undefined

    try {
      const order = await this.customerOrders.show(orderId, userId)
      return response.ok({ data: order })
    } catch (error: any) {
      if (error.name === 'E_ROW_NOT_FOUND') {
        logger.error('Customer order not found or unauthorized:', { orderId, userId })
        return response.notFound({ message: 'Order not found' })
      }
      logger.error('Failed to fetch customer order details', error)
      return response.internalServerError({
        message: error.message || 'Failed to fetch order details',
      })
    }
  }

  async update({ request, response, auth }: HttpContext) {
    const orderId = request.param('id')
    const user = auth.user!
    const role = user.userType === 'employee' ? 'employee' : 'customer'

    logger.info('>>> CUSTOMER_ORDERS_UPDATE_CALLED')
    logger.info({ orderId, role }, 'Received request to update customer order')

    const validateRequest = CustomerOrderUpdateRequestSchema.safeParse(request.body())

    if (!validateRequest.success) {
      logger.warn('Invalid customer order update params', validateRequest.error.message)
      return response.badRequest(validateRequest.error)
    }

    try {
      const order = await this.customerOrders.update(orderId, validateRequest.data, role)
      return response.ok({ data: order })
    } catch (error: any) {
      if (error.name === 'E_ROW_NOT_FOUND') {
        logger.error('Customer order not found:', { orderId })
        return response.notFound({ message: 'Order not found' })
      }
      logger.error('Failed to update customer order', error)
      return response.internalServerError({
        message: error.message || 'Failed to update order',
      })
    }
  }

  async cancelRequest({ request, response, auth }: HttpContext) {
    const orderId = request.param('id')
    const userId = auth.user!.id
    logger.info('Customer requesting order cancellation:', { orderId, userId })

    try {
      const order = await this.customerOrders.cancelRequest(orderId, userId)
      return response.ok({ data: order, message: 'Cancel request submitted successfully' })
    } catch (error: any) {
      if (error.name === 'E_ROW_NOT_FOUND') {
        return response.notFound({ message: 'Order not found' })
      }
      logger.error('Failed to submit cancel request', error)
      return response.badRequest({ message: error.message || 'Failed to submit cancel request' })
    }
  }

  async approveCancelRequest({ request, response, auth }: HttpContext) {
    const orderId = request.param('id')
    const user = auth.user!

    if (user.userType !== UserType.EMPLOYEE) {
      return response.forbidden({ message: 'Only employees can approve cancel requests.' })
    }

    logger.info('Employee approving cancel request:', { orderId })

    try {
      const order = await this.customerOrders.approveCancelRequest(orderId)
      return response.ok({ data: order, message: 'Cancel request approved successfully' })
    } catch (error: any) {
      if (error.name === 'E_ROW_NOT_FOUND') {
        return response.notFound({ message: 'Order not found' })
      }
      logger.error('Failed to approve cancel request', error)
      return response.badRequest({ message: error.message || 'Failed to approve cancel request' })
    }
  }

  async confirmCancelRequest({ request, response, auth }: HttpContext) {
    const orderId = request.param('id')
    const user = auth.user!

    if (user.userType !== UserType.EMPLOYEE) {
      return response.forbidden({ message: 'Only employees can reject cancel requests.' })
    }

    logger.info('Employee rejecting cancel request:', { orderId })

    try {
      const order = await this.customerOrders.confirmCancelRequest(orderId)
      return response.ok({ data: order, message: 'Cancel request rejected, order restored' })
    } catch (error: any) {
      if (error.name === 'E_ROW_NOT_FOUND') {
        return response.notFound({ message: 'Order not found' })
      }
      logger.error('Failed to reject cancel request', error)
      return response.badRequest({ message: error.message || 'Failed to reject cancel request' })
    }
  }
}
