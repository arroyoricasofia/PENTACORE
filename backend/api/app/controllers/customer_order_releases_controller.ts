import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import { CustomerOrderReleasesService } from '#services/customer_order_releases_service'

@inject()
export default class CustomerOrderReleasesController {
  constructor(protected customerOrderReleases: CustomerOrderReleasesService) {}
  async index({}: HttpContext) {}

  async store({}: HttpContext) {}

  async show({}: HttpContext) {}

  async update({}: HttpContext) {}

  async destroy({}: HttpContext) {}

  async confirm({}: HttpContext) {}
}
