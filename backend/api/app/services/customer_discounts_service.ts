import { inject } from '@adonisjs/core'
import CustomerProfile from '#models/customer_profile'
import User from '#models/user'
import logger from '@adonisjs/core/services/logger'
import AuditService from '#services/audit_service'
import type { HttpContext } from '@adonisjs/core/http'

@inject()
export class CustomerDiscountsService {
  constructor(protected audit: AuditService) {}

  async updateDiscount(userId: string, discount: number, actor?: User, ctx?: HttpContext) {
    logger.info('Updating customer discount for user %s to %d%', userId, discount)

    const user = await User.findOrFail(userId)

    let profile = await CustomerProfile.query().where('userId', user.id).first()
    const oldDiscount = profile?.discount ?? 0

    if (!profile) {
      profile = await CustomerProfile.create({ userId: user.id, discount })
    } else {
      profile.discount = discount
      await profile.save()
    }

    if (actor) {
      await this.audit.log(actor, {
        event: 'customer.discount_updated',
        auditableType: 'CustomerProfile',
        auditableId: profile.id.toString(),
        oldValues: { discount: oldDiscount },
        newValues: { discount },
        ctx,
      })
    }

    return {
      userId: user.id,
      discount: profile.discount,
    }
  }

  async clearDiscount(userId: string, actor?: User, ctx?: HttpContext) {
    return this.updateDiscount(userId, 0, actor, ctx)
  }
}
