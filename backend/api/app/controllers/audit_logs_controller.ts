import type { HttpContext } from '@adonisjs/core/http'
import { IndexPageRequestSchema } from '@pentacore/validators'
import { inject } from '@adonisjs/core'
import AuditService from '#services/audit_service'
import { z } from 'zod'
import UnifiedPolicy from '#policies/unified_policy'

@inject()
export default class AuditLogsController {
  constructor(protected auditLogs: AuditService) {}

  async index({ logger, request, response, bouncer }: HttpContext) {
    logger.trace('Audit logs index requested')
    await bouncer.with(UnifiedPolicy).authorize('systemAdminOnly')

    const validateParams = IndexPageRequestSchema.safeParse(request.qs())

    if (!validateParams.success) {
      logger.warn({ error: validateParams.error.message }, 'Invalid audit log index request')
      return response.badRequest(validateParams.error.message)
    }

    const logs = await this.auditLogs.index(validateParams.data.page, validateParams.data.pageSize)
    return response.ok(logs)
  }

  async show({ logger, params, response, bouncer }: HttpContext) {
    logger.trace('Audit log show requested for id: %s', params.id)
    await bouncer.with(UnifiedPolicy).authorize('systemAdminOnly')

    const validateParams = z.coerce.number().safeParse(params.id)

    if (!validateParams.success) {
      logger.warn({ error: validateParams.error.message }, 'Invalid audit log request')
      return response.badRequest(validateParams.error.message)
    }

    const log = await this.auditLogs.show(validateParams.data)
    return response.ok({ data: log })
  }

  async destroy({ logger, params, response, bouncer }: HttpContext) {
    logger.trace('Audit log destroy requested for id: %s', params.id)
    await bouncer.with(UnifiedPolicy).authorize('rootOnly')

    const validateParams = z.coerce.number().safeParse(params.id)

    if (!validateParams.success) {
      logger.warn({ error: validateParams.error.message }, 'Invalid audit log destroy request')
      return response.badRequest(validateParams.error.message)
    }

    await this.auditLogs.delete(validateParams.data)
    return response.noContent()
  }
}
