import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import cache from '@adonisjs/cache/services/main'
import Permission from '#models/permission'
import UnifiedPolicy from '#policies/unified_policy'
import { PermissionAction } from '@pentacore/models'

@inject()
export default class PermissionsController {
  async index({ logger, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.PERMISSION_READ)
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
