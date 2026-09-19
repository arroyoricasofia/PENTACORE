import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import { CustomerCouponsService } from '#services/customer_coupons_service'
import UnifiedPolicy from '#policies/unified_policy'
import { PermissionAction } from '@pentacore/models'
import { ClaimCouponByCodeRequestSchema } from '@pentacore/validators'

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

  async claimByCode({ auth, request, response, bouncer }: HttpContext) {
    const user = auth.getUserOrFail()
    await bouncer.with(UnifiedPolicy).authorize('resource', user.id, PermissionAction.COUPON_READ)

    const validated = ClaimCouponByCodeRequestSchema.safeParse(request.body())
    if (!validated.success) {
      return response.badRequest({
        message: validated.error.issues[0]?.message || 'Invalid coupon code format',
      })
    }

    return await this.customerCoupons.claimCouponByCode(user.id, validated.data.code)
  }
}
