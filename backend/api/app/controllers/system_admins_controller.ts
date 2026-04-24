import type { HttpContext } from '@adonisjs/core/http'
import { z } from 'zod'
import { SystemAdminsService } from '#services/system_admins_service'
import { inject } from '@adonisjs/core'
import { CreateSystemAdminRequestSchema, IndexPageRequestSchema } from '@pentacore/validators'
import { UserType } from '@pentacore/models/enums/user_type.js'

@inject()
export default class SystemAdminsController {
  constructor(protected systemAdmins: SystemAdminsService) {}

  async index({ logger, auth, request, response }: HttpContext) {
    logger.trace('SystemAdminsController.index called')
    const user = auth.user!

    if (user.userType !== UserType.ROOT) {
      return response.unauthorized({ message: 'Unauthorized' })
    }

    const validateParams = IndexPageRequestSchema.safeParse(request.qs())

    if (!validateParams.success) {
      logger.warn({ error: validateParams.error.message }, 'Invalid system admin index request')
      return response.badRequest(validateParams.error)
    }

    const admins = await this.systemAdmins.index(
      validateParams.data.page,
      validateParams.data.pageSize
    )
    return response.ok(admins)
  }

  async store({ logger, auth, request, response }: HttpContext) {
    logger.trace('SystemAdminsController.store called')
    const user = auth.user!

    if (user.userType !== UserType.ROOT) {
      return response.unauthorized({ message: 'Unauthorized' })
    }

    const validateRequest = CreateSystemAdminRequestSchema.safeParse(request.body())

    if (!validateRequest.success) {
      logger.warn({ error: validateRequest.error.message }, 'Invalid create system admin request')
      return response.badRequest(validateRequest.error)
    }

    const result = await this.systemAdmins.store(validateRequest.data)
    return response.created(result)
  }

  async show({ logger, auth, params, response }: HttpContext) {
    logger.trace('SystemAdminsController.show called')
    const user = auth.user!

    if (user.userType !== UserType.ROOT) {
      return response.unauthorized({ message: 'Unauthorized' })
    }

    const validateParams = z.uuid().safeParse(params.id)

    if (!validateParams.success) {
      logger.warn({ error: validateParams.error.message }, 'Invalid system admin show request')
      return response.badRequest(validateParams.error)
    }

    const admin = await this.systemAdmins.show(validateParams.data)
    return response.ok({ data: admin })
  }

  async destroy({ logger, auth, params, response }: HttpContext) {
    logger.trace('SystemAdminsController.destroy called')
    const user = auth.user!

    if (user.userType !== UserType.ROOT) {
      return response.unauthorized({ message: 'Unauthorized' })
    }

    const validateParams = z.uuid().safeParse(params.id)

    if (!validateParams.success) {
      logger.warn({ error: validateParams.error.message }, 'Invalid system admin destroy request')
      return response.badRequest(validateParams.error)
    }

    await this.systemAdmins.delete(validateParams.data)
    return response.noContent()
  }

  async resetPassword({ logger, auth, params, response }: HttpContext) {
    logger.trace('SystemAdminsController.resetPassword called')
    const user = auth.user!

    if (user.userType !== UserType.ROOT) {
      return response.unauthorized({ message: 'Unauthorized' })
    }

    const validateId = z.uuid().safeParse(params.id)

    if (!validateId.success) {
      logger.warn(
        { error: validateId.error.message },
        'Invalid system admin reset password request'
      )
      return response.badRequest(validateId.error)
    }

    const password = await this.systemAdmins.resetPassword(validateId.data)
    return response.ok({ password })
  }
}
