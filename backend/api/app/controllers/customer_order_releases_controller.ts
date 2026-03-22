import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import { CustomerOrderReleasesService } from '#services/customer_order_releases_service'
import logger from '@adonisjs/core/services/logger'
import { CustomerOrderReleaseIndexSchema } from '@pentacore/validators'

@inject()
export default class CustomerOrderReleasesController {
  constructor(protected customerOrderReleases: CustomerOrderReleasesService) {}
  async index({ request, response }: HttpContext) {
    logger.info('Getting release forms', request.qs())

    const validateRequest = CustomerOrderReleaseIndexSchema.safeParse(request.qs())

    if (!validateRequest.success) {
      logger.warn('invalid customer order release index request', validateRequest.error)
      return response.badRequest(validateRequest.error)
    }

    const releases = this.customerOrderReleases.index(validateRequest.data)
    logger.info('Successfully retrieved release forms', releases)
    return response.ok(releases)
  }

  async store({}: HttpContext) {}

  async show({}: HttpContext) {}

  async update({}: HttpContext) {}

  async destroy({}: HttpContext) {}

  async getReleaseForm({}: HttpContext) {}

  async confirm({}: HttpContext) {}
}
