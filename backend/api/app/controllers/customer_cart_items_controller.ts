import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import { CustomerCartItemsService } from '#services/customer_cart_items_service'

@inject()
export default class CustomerCartItemsController {
  constructor(protected customerCartItems: CustomerCartItemsService) {}
  async index({}: HttpContext) {}

  async store({}: HttpContext) {}

  async show({}: HttpContext) {}

  async update({}: HttpContext) {}

  async destroy({}: HttpContext) {}
}
