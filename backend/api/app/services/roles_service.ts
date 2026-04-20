import logger from '@adonisjs/core/services/logger'
import cache from '@adonisjs/cache/services/main'
import { type RoleCreateRequest, type RoleUpdateRequest } from '@pentacore/validators'
import Role from '#models/role'

export default class RolesService {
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

  async store(request: RoleCreateRequest) {
    logger.info('Creating new role')

    const role = await Role.create({
      roleName: request.name,
    })

    if (request.permissions && request.permissions.length > 0) {
      await role.related('permissions').sync(request.permissions)
    }

    await cache.delete({ key: 'roles' })

    logger.info('Successfully created new role')
    return role
  }

  async show(id: number) {
    logger.info(`Retrieving role with id: ${id}`)

    const role = await Role.query().where('id', id).preload('permissions').firstOrFail()

    logger.info(`Successfully retrieved role with id: ${id}`)
    return role
  }

  async update(id: number, request: RoleUpdateRequest) {
    logger.info(`Updating role with id: ${id}`)

    const role = await Role.findOrFail(id)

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
    return role
  }

  async destroy(id: number) {
    logger.info(`Deleting role with id: ${id}`)

    const role = await Role.findOrFail(id)
    await role.delete()

    await cache.delete({ key: 'roles' })

    logger.info(`Successfully deleted role with id: ${id}`)
  }
}
