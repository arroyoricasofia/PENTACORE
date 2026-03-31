import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import { CustomerCouponsService } from '#services/customer_coupons_service'

@inject()
export default class CustomerCouponsController {
  constructor(protected customerCoupons: CustomerCouponsService) {}

  async getActive({ auth }: HttpContext) {
    const user = auth.getUserOrFail()
    return await this.customerCoupons.getActiveCoupons(user.id)
  }

  async getAvailable({ auth }: HttpContext) {
    const user = auth.getUserOrFail()
    return await this.customerCoupons.getAvailableCoupons(user.id)
  }

  async claim({ auth, params }: HttpContext) {
    const user = auth.getUserOrFail()
    const couponId = params.id
    return await this.customerCoupons.claimCoupon(user.id, couponId)
  }

  // Keeping original stubs if they are used elsewhere, but they are currently empty
  async index({}: HttpContext) {}
  async store({}: HttpContext) {}
  async give({}: HttpContext) {}
}
