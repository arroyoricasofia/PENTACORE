import type { HttpContext } from '@adonisjs/core/http'
import RolesService from '#services/roles_service'
import { inject } from '@adonisjs/core'
import { z } from 'zod'
import { RoleCreateRequestSchema, RoleUpdateRequestSchema } from '@pentacore/validators'
import UnifiedPolicy from '#policies/unified_policy'
import { PermissionAction } from '@pentacore/models'

@inject()
export default class RolesController {
  constructor(protected roles: RolesService) {}

  async index({ logger, response, bouncer }: HttpContext) {
    logger.trace('Retrieving roles list')
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.ROLE_READ)
    try {
      const roles = await this.roles.index()
      return response.ok({ data: roles })
    } catch (error) {
      logger.error('Unable to retrieve roles', error)
      return response.internalServerError({ message: 'Unable to retrieve roles' })
    }
  }

  async indexNames({ logger, response, bouncer }: HttpContext) {
    logger.trace('Retrieving role names list')
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.EMPLOYEE_READ)
    try {
      const roles = await this.roles.indexNames()
      return response.ok({ data: roles })
    } catch (error) {
      logger.error('Unable to retrieve role names', error)
      return response.internalServerError({ message: 'Unable to retrieve role names' })
    }
  }

  async store({ logger, request, response, bouncer }: HttpContext) {
    logger.trace('Creating a new role', { body: request.body() })
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.ROLE_MANAGE)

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

  async show({ logger, params, response, bouncer }: HttpContext) {
    logger.trace(`Retrieving role id=${params.id}`)
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.ROLE_READ)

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

  async update({ logger, params, request, response, bouncer }: HttpContext) {
    logger.trace(`Updating role id=${params.id}`, { body: request.body() })
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.ROLE_MANAGE)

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

  async destroy({ logger, params, response, bouncer }: HttpContext) {
    logger.trace(`Deleting role id=${params.id}`)
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.ROLE_MANAGE)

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
