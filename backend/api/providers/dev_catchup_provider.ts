import type { ApplicationService } from '@adonisjs/core/types'
import DevCatchupSeederService from '#services/dev_catchup_seeder_service'

export default class DevCatchupProvider {
  constructor(protected app: ApplicationService) {}

  async ready() {
    // Only execute automatic catchup when running locally in development mode
    if (this.app.getEnvironment() === 'web' && this.app.inDev) {
      // Execute asynchronously so server startup is not blocked
      DevCatchupSeederService.catchUpIfNeeded()
    }
  }
}
