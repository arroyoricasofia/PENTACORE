import { AddressService } from '#services/address_service'
import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import logger from '@adonisjs/core/services/logger'

@inject()
export default class AddressesController {
  constructor(protected address: AddressService) {}

  async getCountries({ params, response }: HttpContext) {
    logger.info('Fetching countries', { params })

    const countries = await this.address.getCountries()
    return response.ok({ data: countries })
  }
}
