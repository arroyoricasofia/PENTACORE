import type { HttpContext } from '@adonisjs/core/http'
import logger from '@adonisjs/core/services/logger'
import RolesService from '#services/roles_service'
import { inject } from '@adonisjs/core'
import { z } from 'zod'
import { RoleCreateRequestSchema, RoleUpdateRequestSchema } from '@pentacore/validators'

@inject()
export default class RolesController {
  constructor(protected roles: RolesService) {}

  async index({ response }: HttpContext) {
    logger.info('Retrieving roles list')
    try {
      const roles = await this.roles.index()
      return response.ok({ data: roles })
    } catch (error) {
      logger.error('Unable to retrieve roles', error)
      return response.internalServerError({ message: 'Unable to retrieve roles' })
    }
  }

  async store({ request, response }: HttpContext) {
    logger.info('Creating a new role', { body: request.body() })

    const validateBody = RoleCreateRequestSchema.safeParse(request.body())
    if (!validateBody.success) {
      logger.warn('Invalid role create request', validateBody.error)
      return response.badRequest(validateBody.error)
    }

    try {
      const role = await this.roles.store(validateBody.data)
      return response.created({ data: role })
    } catch (error) {
      logger.error('Unable to create role', error)
      return response.internalServerError({ message: 'Unable to create role' })
    }
  }

  async show({ params, response }: HttpContext) {
    logger.info(`Retrieving role id=${params.id}`)

    const validateId = z.coerce.number().safeParse(params.id)
    if (!validateId.success) {
      logger.warn('Invalid role ID', validateId.error)
      return response.badRequest(validateId.error)
    }

    try {
      const role = await this.roles.show(validateId.data)
      return response.ok({ data: role })
    } catch (error) {
      logger.error('Unable to retrieve role', error)
      return response.internalServerError({ message: 'Unable to retrieve role' })
    }
  }

  async update({ params, request, response }: HttpContext) {
    logger.info(`Updating role id=${params.id}`, { body: request.body() })

    const validateId = z.coerce.number().safeParse(params.id)
    if (!validateId.success) {
      logger.warn('Invalid role ID', validateId.error)
      return response.badRequest(validateId.error)
    }

    const validateBody = RoleUpdateRequestSchema.safeParse(request.body())
    if (!validateBody.success) {
      logger.warn('Invalid role update request', validateBody.error)
      return response.badRequest(validateBody.error)
    }

    try {
      const role = await this.roles.update(validateId.data, validateBody.data)
      return response.ok({ data: role })
    } catch (error) {
      logger.error('Unable to update role', error)
      return response.internalServerError({ message: 'Unable to update role' })
    }
  }

  async destroy({ params, response }: HttpContext) {
    logger.info(`Deleting role id=${params.id}`)

    const validateId = z.coerce.number().safeParse(params.id)
    if (!validateId.success) {
      logger.warn('Invalid role ID', validateId.error)
      return response.badRequest(validateId.error)
    }

    try {
      await this.roles.destroy(validateId.data)
      return response.noContent()
    } catch (error) {
      logger.error('Unable to delete role', error)
      return response.internalServerError({ message: 'Unable to delete role' })
    }
  }
}
