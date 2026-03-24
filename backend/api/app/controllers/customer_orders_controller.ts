import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import { CustomerOrdersService } from '#services/customer_orders_service'
import {
  CustomerOrderIndexRequestSchema,
  CustomerOrderCreateRequestSchema,
} from '@pentacore/validators'
import logger from '@adonisjs/core/services/logger'

@inject()
export default class CustomerOrdersController {
  constructor(protected customerOrders: CustomerOrdersService) {}

  async index({ request, response }: HttpContext) {
    logger.info('Received request to list customer orders:', request.qs())
    const validateRequest = CustomerOrderIndexRequestSchema.safeParse(request.qs())

    if (!validateRequest.success) {
      logger.error('Invalid customer order index request params:', validateRequest.error)
      return response.badRequest(validateRequest.error)
    }

    const orders = await this.customerOrders.index(validateRequest.data)
    return response.ok({ data: orders })
  }

  async store({ request, response, auth }: HttpContext) {
    logger.info('Received request to create customer order')
    const validateRequest = CustomerOrderCreateRequestSchema.safeParse(request.body())

    if (!validateRequest.success) {
      logger.error('Invalid customer order create payload:', validateRequest.error)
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

  async show({}: HttpContext) {}

  async update({}: HttpContext) {}

  async cancelRequest({}: HttpContext) {}

  async approveCancelRequest({}: HttpContext) {}

  async confirmCancelRequest({}: HttpContext) {}
}
