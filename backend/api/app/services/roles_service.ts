import logger from '@adonisjs/core/services/logger'
import cache from '@adonisjs/cache/services/main'
import { type RoleCreateRequest, type RoleUpdateRequest } from '@pentacore/validators'
import Role from '#models/role'
import AuditService from '#services/audit_service'
import type User from '#models/user'
import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'

@inject()
export default class RolesService {
  constructor(protected audit: AuditService) {}

  async index() {
    logger.info('Retrieving all roles')

    const roles = await cache.getOrSet({
      key: `roles`,
      ttl: '10m',
      factory: async () => await Role.query().preload('permissions').exec(),
    })

    logger.info('Successfully retrieved all roles')
    return roles
  }

  async indexNames() {
    logger.info('Retrieving role names')

    const roles = await cache.getOrSet({
      key: `roles`,
      ttl: '10m',
      factory: async () => await Role.query().preload('permissions').exec(),
    })

    logger.info('Successfully retrieved role names')
    return roles.map((role) => ({
      id: role.id,
      roleName: role.roleName,
      slug: role.slug,
    }))
  }

  async store(request: RoleCreateRequest, actor?: User, ctx?: HttpContext) {
    logger.info('Creating new role')

    const role = await Role.create({
      roleName: request.name,
    })

    if (request.permissions && request.permissions.length > 0) {
      await role.related('permissions').sync(request.permissions)
    }

    await cache.delete({ key: 'roles' })

    logger.info('Successfully created new role')

    if (actor) {
      await this.audit.log(actor, {
        event: 'role.created',
        auditableType: 'Role',
        auditableId: role.id.toString(),
        newValues: role.toJSON(),
        ctx,
      })
    }

    return role
  }

  async show(id: number) {
    logger.info(`Retrieving role with id: ${id}`)

    const role = await Role.query().where('id', id).preload('permissions').firstOrFail()

    logger.info(`Successfully retrieved role with id: ${id}`)
    return role
  }

  async update(id: number, request: RoleUpdateRequest, actor?: User, ctx?: HttpContext) {
    logger.info(`Updating role with id: ${id}`)

    const role = await Role.findOrFail(id)
    const oldValues = role.toJSON()

    if (request.name) {
      role.merge({
        roleName: request.name,
      })
      await role.save()
    }

    if (request.permissions) {
      await role.related('permissions').sync(request.permissions)
    }

    await cache.delete({ key: 'roles' })

    await role.load('permissions')

    logger.info(`Successfully updated role with id: ${id}`)

    if (actor) {
      await this.audit.log(actor, {
        event: 'role.updated',
        auditableType: 'Role',
        auditableId: role.id.toString(),
        oldValues,
        newValues: role.toJSON(),
        ctx,
      })
    }

    return role
  }

  async destroy(id: number, actor?: User, ctx?: HttpContext) {
    logger.info(`Deleting role with id: ${id}`)

    const role = await Role.findOrFail(id)
    const oldValues = role.toJSON()
    await role.delete()

    await cache.delete({ key: 'roles' })

    logger.info(`Successfully deleted role with id: ${id}`)

    if (actor) {
      await this.audit.log(actor, {
        event: 'role.deleted',
        auditableType: 'Role',
        auditableId: role.id.toString(),
        oldValues,
        ctx,
      })
    }
  }
}
