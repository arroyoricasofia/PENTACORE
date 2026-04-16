import { AddressService } from '#services/address_service'
import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import logger from '@adonisjs/core/services/logger'

@inject()
export default class AddressesController {
  constructor(protected address: AddressService) {}

  async getCountries({ response }: HttpContext) {
    logger.info('Fetching countries')
    const countries = await this.address.getCountries()
    return response.ok({ data: countries })
  }

  async getProvinces({ response }: HttpContext) {
    logger.info('Fetching PSGC provinces')
    const provinces = await this.address.getProvinces()
    return response.ok({ data: provinces })
  }

  async getCitiesMunicipalities({ request, response }: HttpContext) {
    const provinceCode = request.qs().provinceCode as string | undefined
    logger.info('Fetching PSGC cities/municipalities', { provinceCode })
    const cities = await this.address.getCitiesMunicipalities(provinceCode)
    return response.ok({ data: cities })
  }
}
