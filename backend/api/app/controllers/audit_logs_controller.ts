import type { HttpContext } from '@adonisjs/core/http'
import { IndexPageRequestSchema } from '@pentacore/validators'
import { inject } from '@adonisjs/core'
import AuditService from '#services/audit_service'
import { z } from 'zod'
import { UserType } from '@pentacore/models'

@inject()
export default class AuditLogsController {
  constructor(protected auditLogs: AuditService) {}

  async index({ logger, request, auth, response }: HttpContext) {
    logger.trace('Audit logs index requested')

    const user = auth.user!

    if (user.userType !== UserType.ROOT && user.userType !== UserType.SYSTEM_ADMIN) {
      return response.unauthorized({ message: 'Unauthorized' })
    }

    const validateParams = IndexPageRequestSchema.safeParse(request.qs())

    if (!validateParams.success) {
      logger.warn({ error: validateParams.error.message }, 'Invalid audit log index request')
      return response.badRequest(validateParams.error)
    }

    const logs = await this.auditLogs.index(validateParams.data.page, validateParams.data.pageSize)
    return response.ok(logs)
  }

  async show({ logger, auth, params, response }: HttpContext) {
    logger.trace('Audit log show requested for id: %s', params.id)

    const user = auth.user!

    if (user.userType !== UserType.ROOT && user.userType !== UserType.SYSTEM_ADMIN) {
      return response.unauthorized({ message: 'Unauthorized' })
    }

    const validateParams = z.coerce.number().safeParse(params.id)

    if (!validateParams.success) {
      logger.warn({ error: validateParams.error.message }, 'Invalid audit log request')
      return response.badRequest(validateParams.error)
    }

    const log = await this.auditLogs.show(validateParams.data)
    return response.ok({ data: log })
  }

  async destroy({ logger, auth, params, response }: HttpContext) {
    logger.trace('Audit log destroy requested for id: %s', params.id)

    const user = auth.user!

    if (user.userType !== UserType.ROOT) {
      return response.unauthorized({ message: 'Unauthorized' })
    }

    const validateParams = z.coerce.number().safeParse(params.id)

    if (!validateParams.success) {
      logger.warn({ error: validateParams.error.message }, 'Invalid audit log destroy request')
      return response.badRequest(validateParams.error)
    }

    await this.auditLogs.delete(validateParams.data)
    return response.noContent()
  }
}
