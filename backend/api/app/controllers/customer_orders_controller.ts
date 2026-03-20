import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import { CustomerOrdersService } from '#services/customer_orders_service'

@inject()
export default class CustomerOrdersController {
  constructor(protected customerOrders: CustomerOrdersService) {}
  async index({}: HttpContext) {}

  async store({}: HttpContext) {}

  async show({}: HttpContext) {}

  async update({}: HttpContext) {}

  async cancelRequest({}: HttpContext) {}

  async approveCancelRequest({}: HttpContext) {}

  async confirmCancelRequest({}: HttpContext) {}
}
