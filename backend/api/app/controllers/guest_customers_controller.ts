import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import { GuestCustomersService } from '#services/guest_customers_service'

@inject()
export default class GuestCustomersController {
  constructor(protected guestCustomers: GuestCustomersService) {}
  async index({}: HttpContext) {}

  async store({}: HttpContext) {}

  async show({}: HttpContext) {}

  async update({}: HttpContext) {}

  async destroy({}: HttpContext) {}
}
