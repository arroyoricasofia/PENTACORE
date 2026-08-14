import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import { CustomerNotesService } from '#services/customer_notes_service'
import { z } from 'zod'
import UnifiedPolicy from '#policies/unified_policy'
import { PermissionAction } from '@pentacore/models'

@inject()
export default class CustomerNotesController {
  constructor(protected customerNotes: CustomerNotesService) {}

  async update({ logger, params, request, response, auth, bouncer }: HttpContext) {
    logger.trace('CustomerNotesController update called', { params, body: request.body() })
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.CUSTOMER_NOTES_MANAGE)

    const validateId = z.uuid().safeParse(params.id)
    if (!validateId.success) {
      logger.warn('Invalid user id: %o', validateId.error.message)
      return response.badRequest(validateId.error.message)
    }

    const validateBody = z
      .object({
        note: z.string().nullable().optional(),
      })
      .safeParse(request.body())

    if (!validateBody.success) {
      logger.warn('Invalid request body: %o', validateBody.error.message)
      return response.badRequest(validateBody.error.message)
    }

    const updated = await this.customerNotes.updateNote(
      validateId.data,
      validateBody.data.note ?? null,
      auth.user,
      { logger, params, request, response, auth, bouncer } as unknown as HttpContext
    )

    logger.info('CustomerNotesController update succeeded', { userId: validateId.data })
    return response.ok({ data: updated })
  }

  async destroy({ logger, params, request, response, auth, bouncer }: HttpContext) {
    logger.trace('CustomerNotesController destroy called', { params })
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.CUSTOMER_NOTES_MANAGE)
    const validateId = z.uuid().safeParse(params.id)

    if (!validateId.success) {
      logger.warn('Invalid user id for customer note destroy: %o', validateId.error.message)
      return response.badRequest(validateId.error.message)
    }

    const updated = await this.customerNotes.clearNote(validateId.data, auth.user, {
      logger,
      params,
      request,
      response,
      auth,
      bouncer,
    } as unknown as HttpContext)

    logger.info('CustomerNotesController destroy succeeded', { userId: validateId.data })
    return response.ok({ data: updated })
  }
}
