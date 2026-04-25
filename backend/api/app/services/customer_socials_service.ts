import {
  type CustomerSocialCreateRequest,
  type CustomerSocialUpdateRequest,
} from '@pentacore/validators'
import CustomerSocial from '#models/customer_social'
import AuditService from '#services/audit_service'
import type User from '#models/user'
import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'

@inject()
export class CustomerSocialsService {
  constructor(protected audit: AuditService) {}
  async createSocial(
    userId: string,
    request: CustomerSocialCreateRequest,
    actor?: User,
    ctx?: HttpContext
  ) {
    const social = await CustomerSocial.create({
      userId,
      platform: request.platform,
      url: request.url,
    })

    if (actor) {
      await this.audit.log(actor, {
        event: 'customer.social_added',
        auditableType: 'CustomerSocial',
        auditableId: social.id.toString(),
        newValues: social.toJSON(),
        ctx,
      })
    }

    return social
  }

  async updateSocial(
    id: number,
    request: CustomerSocialUpdateRequest,
    actor?: User,
    ctx?: HttpContext
  ) {
    const social = await CustomerSocial.findOrFail(id)
    const oldValues = social.toJSON()

    if (request.platform !== undefined) {
      social.platform = request.platform
    }
    if (request.url !== undefined) {
      social.url = request.url
    }

    await social.save()

    if (actor) {
      await this.audit.log(actor, {
        event: 'customer.social_updated',
        auditableType: 'CustomerSocial',
        auditableId: social.id.toString(),
        oldValues,
        newValues: social.toJSON(),
        ctx,
      })
    }

    return social
  }

  async deleteSocial(id: number, actor?: User, ctx?: HttpContext) {
    const social = await CustomerSocial.findOrFail(id)
    const oldValues = social.toJSON()
    await social.delete()

    if (actor) {
      await this.audit.log(actor, {
        event: 'customer.social_removed',
        auditableType: 'CustomerSocial',
        auditableId: id.toString(),
        oldValues,
        ctx,
      })
    }
  }
}
