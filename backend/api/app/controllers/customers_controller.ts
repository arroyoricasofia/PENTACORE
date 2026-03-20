import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import { CustomersService } from '#services/customers_service'

@inject()
export default class CustomersController {
  constructor(protected customers: CustomersService) {}
  async index({}: HttpContext) {}

  async show({}: HttpContext) {}

  async update({}: HttpContext) {}

  async destroy({}: HttpContext) {}

  async showAddresses({}: HttpContext) {}

  async updateAddress({}: HttpContext) {}

  async storeAddress({}: HttpContext) {}

  async setShippingAddress({}: HttpContext) {}

  async setBillingAddress({}: HttpContext) {}
}
