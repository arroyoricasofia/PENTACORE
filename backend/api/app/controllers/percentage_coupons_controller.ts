import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import { PercentageCouponsService } from '#services/percentage_coupons_service'

@inject()
export default class PercentageCouponsController {
  constructor(protected percentageCoupons: PercentageCouponsService) {}
  async store({}: HttpContext) {}

  async show({}: HttpContext) {}

  async update({}: HttpContext) {}
}
