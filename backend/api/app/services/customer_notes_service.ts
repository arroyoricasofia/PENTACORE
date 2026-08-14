import { inject } from '@adonisjs/core'
import CustomerProfile from '#models/customer_profile'
import User from '#models/user'
import logger from '@adonisjs/core/services/logger'
import AuditService from '#services/audit_service'
import type { HttpContext } from '@adonisjs/core/http'
import { DateTime } from 'luxon'

@inject()
export class CustomerNotesService {
  constructor(protected audit: AuditService) {}

  async updateNote(userId: string, note: string | null, actor?: User, ctx?: HttpContext) {
    logger.info('Updating customer note for user %s', userId)

    const user = await User.findOrFail(userId)

    let profile = await CustomerProfile.query().where('userId', user.id).first()
    const oldNote = profile?.note ?? null

    if (!profile) {
      profile = await CustomerProfile.create({
        userId: user.id,
        note,
        noteUpdatedBy: actor?.id ?? null,
        noteUpdatedAt: DateTime.now(),
      })
    } else {
      profile.note = note
      profile.noteUpdatedBy = actor?.id ?? null
      profile.noteUpdatedAt = DateTime.now()
      await profile.save()
    }

    if (actor) {
      await this.audit.log(actor, {
        event: 'customer.note_updated',
        auditableType: 'CustomerProfile',
        auditableId: profile.id.toString(),
        oldValues: { note: oldNote },
        newValues: { note },
        ctx,
      })
    }

    return true
  }

  async clearNote(userId: string, actor?: User, ctx?: HttpContext) {
    return this.updateNote(userId, null, actor, ctx)
  }
}
