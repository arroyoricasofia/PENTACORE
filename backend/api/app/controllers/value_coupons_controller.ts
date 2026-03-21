import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import { ValueCouponsService } from '#services/value_coupons_service'

@inject()
export default class ValueCouponsController {
  constructor(protected valueCoupons: ValueCouponsService) {}
  async store({}: HttpContext) {}

  async show({}: HttpContext) {}

  async update({}: HttpContext) {}
}
