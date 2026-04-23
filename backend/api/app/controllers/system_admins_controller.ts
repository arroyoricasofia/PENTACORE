import type { HttpContext } from '@adonisjs/core/http'
import { z } from 'zod'
import { SystemAdminsService } from '#services/system_admins_service'
import { inject } from '@adonisjs/core'
import { CreateSystemAdminRequestSchema, PageRequestSchema } from '@pentacore/validators'
import { UserType } from '@pentacore/models/enums/user_type.js'

@inject()
export default class SystemAdminsController {
  constructor(protected systemAdmins: SystemAdminsService) {}

  async index({ logger, auth, params, response }: HttpContext) {
    const user = auth.user!

    if (user.userType !== UserType.ROOT) {
      return response.unauthorized({ message: 'Unauthorized' })
    }

    const validateParams = PageRequestSchema.safeParse(params)

    if (!validateParams.success) {
      logger.warn({ error: validateParams.error.message }, 'Invalid audit log index request')
      return response.badRequest(validateParams.error)
    }

    const admins = await this.systemAdmins.index(
      validateParams.data.page,
      validateParams.data.pageSize
    )
    return response.ok({ data: admins })
  }

  async store({ logger, auth, request, response }: HttpContext) {
    const user = auth.user!

    if (user.userType !== UserType.ROOT) {
      return response.unauthorized({ message: 'Unauthorized' })
    }

    const validateRequest = CreateSystemAdminRequestSchema.safeParse(request.body())

    if (!validateRequest.success) {
      logger.warn('Invalid create employee request', validateRequest.error)
      return response.badRequest(validateRequest.error)
    }

    return await this.systemAdmins.store(validateRequest.data)
  }

  async destroy({ logger, auth, params, response }: HttpContext) {
    const user = auth.user!

    if (user.userType !== UserType.ROOT) {
      return response.unauthorized({ message: 'Unauthorized' })
    }

    const validateParams = z.uuid().safeParse(params.id)

    if (!validateParams.success) {
      logger.warn({ error: validateParams.error.message }, 'Invalid audit log index request')
      return response.badRequest(validateParams.error)
    }

    const logs = await this.systemAdmins.delete(validateParams.data)
    return response.ok({ data: logs })
  }

  async resetPassword({ logger, auth, params, response }: HttpContext) {
    const user = auth.user!

    if (user.userType !== UserType.ROOT) {
      return response.unauthorized({ message: 'Unauthorized' })
    }

    const validateId = z.uuid().safeParse(params.id)

    if (!validateId.success) {
      logger.error('invalid user Id', validateId.error)
      return response.badRequest(validateId.error)
    }

    const password = await this.systemAdmins.resetPassword(validateId.data)
    return response.ok({ password })
  }
}
