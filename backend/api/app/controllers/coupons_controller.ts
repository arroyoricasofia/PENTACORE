import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import { CouponsService } from '#services/coupons_service'

@inject()
export default class CouponsController {
  constructor(protected coupons: CouponsService) {}

  async index({}: HttpContext) {}

  async destroy({}: HttpContext) {}
}
