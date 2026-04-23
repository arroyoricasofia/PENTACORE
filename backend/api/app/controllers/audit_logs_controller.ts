import type { HttpContext } from '@adonisjs/core/http'
import { PageRequestSchema } from '@pentacore/validators'
import { inject } from '@adonisjs/core'
import AuditService from '#services/audit_service'
import { z } from 'zod'
import { UserType } from '@pentacore/models'

@inject()
export default class AuditLogsController {
  constructor(protected auditLogs: AuditService) {}

  async index({ logger, auth, params, response }: HttpContext) {
    const validateParams = PageRequestSchema.safeParse(params)

    const user = auth.user!

    if (user.userType !== UserType.ROOT && user.userType !== UserType.SYSTEM_ADMIN) {
      return response.unauthorized({ message: 'Unauthorized' })
    }

    if (!validateParams.success) {
      logger.warn({ error: validateParams.error.message }, 'Invalid audit log index request')
      return response.badRequest(validateParams.error)
    }

    const logs = await this.auditLogs.index(validateParams.data.page, validateParams.data.pageSize)
    return response.ok({ data: logs })
  }

  async destroy({ logger, auth, params, response }: HttpContext) {
    const validateParams = z.coerce.number().safeParse(params.id)

    const user = auth.user!

    if (user.userType !== UserType.ROOT) {
      return response.unauthorized({ message: 'Unauthorized' })
    }

    if (!validateParams.success) {
      logger.warn({ error: validateParams.error.message }, 'Invalid audit log index request')
      return response.badRequest(validateParams.error)
    }

    const logs = await this.auditLogs.delete(validateParams.data)
    return response.ok({ data: logs })
  }
}
