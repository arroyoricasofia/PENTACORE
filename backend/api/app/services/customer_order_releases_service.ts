import { type CustomerOrderReleaseIndex } from '@pentacore/validators'
import logger from '@adonisjs/core/services/logger'

export class CustomerOrderReleasesService {
  async index(request: CustomerOrderReleaseIndex) {
    logger.info('Requesting to CustomerOrderReleasesService')
  }

  async store() {}

  async show() {}

  async update() {}

  async destroy() {}

  async downloadReleaseForm() {}

  async confirm() {}
}
