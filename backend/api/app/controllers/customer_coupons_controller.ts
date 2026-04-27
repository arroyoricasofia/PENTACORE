import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import { CustomerCouponsService } from '#services/customer_coupons_service'
import UnifiedPolicy from '#policies/unified_policy'
import { PermissionAction } from '@pentacore/models'

@inject()
export default class CustomerCouponsController {
  constructor(protected customerCoupons: CustomerCouponsService) {}

  async getActive({ auth, bouncer }: HttpContext) {
    const user = auth.getUserOrFail()
    await bouncer.with(UnifiedPolicy).authorize('resource', user.id, PermissionAction.COUPON_READ)
    return await this.customerCoupons.getActiveCoupons(user.id)
  }

  async getAvailable({ auth, bouncer }: HttpContext) {
    const user = auth.getUserOrFail()
    await bouncer.with(UnifiedPolicy).authorize('resource', user.id, PermissionAction.COUPON_READ)
    return await this.customerCoupons.getAvailableCoupons(user.id)
  }

  async claim({ auth, params, bouncer }: HttpContext) {
    const user = auth.getUserOrFail()
    await bouncer.with(UnifiedPolicy).authorize('resource', user.id, PermissionAction.COUPON_READ)
    const couponId = params.id
    return await this.customerCoupons.claimCoupon(user.id, couponId)
  }

  // Keeping original stubs if they are used elsewhere, but they are currently empty
  async index({}: HttpContext) {}
  async store({}: HttpContext) {}
  async give({}: HttpContext) {}
}
