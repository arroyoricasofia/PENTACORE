import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import cache from '@adonisjs/cache/services/main'
import Permission from '#models/permission'

@inject()
export default class PermissionsController {
  async index({ logger }: HttpContext) {
    logger.info('Retrieving all permissions')

    const permissions = await cache.getOrSet({
      key: `permissions`,
      ttl: '10m',
      factory: async () => await Permission.all(),
    })

    logger.info('successfully retrieved all permissions')
    return permissions
  }
}
