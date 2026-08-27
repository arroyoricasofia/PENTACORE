import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import { PortalBadgesService } from '#services/portal_badges_service'
import UnifiedPolicy from '#policies/unified_policy'

@inject()
export default class PortalBadgesController {
  constructor(protected portalBadges: PortalBadgesService) {}

  async index({ auth, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action')

    const user = auth.user!
    const badgeCounts = await this.portalBadges.getBadgeCounts(user)

    return response.ok(badgeCounts)
  }
}
