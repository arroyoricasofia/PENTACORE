import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import { CustomerCouponsService } from '#services/customer_coupons_service'

@inject()
export default class CustomerCouponsController {
  constructor(protected customerCoupons: CustomerCouponsService) {}
  async index({}: HttpContext) {}

  async store({}: HttpContext) {}

  async give({}: HttpContext) {}
}
