// import type { HttpContext } from '@adonisjs/core/http'

import { AddressService } from '#services/address_service'
import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import logger from '@adonisjs/core/services/logger'
import { z } from 'zod'

@inject()
export default class AddressesController {
  constructor(protected address: AddressService) {}

  async getCountries({ params, response }: HttpContext) {
    logger.info('Fetching countries', { params })

    const countries = await this.address.getCountries()
    return response.ok({ data: countries })
  }

  async getCities({ params, response }: HttpContext) {
    logger.info('Fetching cities', { params })
    const validateId = z.coerce.number().positive().safeParse(params.id)

    if (!validateId.success) {
      logger.error('Invalid country ID', validateId.error)
      return response.badRequest(validateId.error)
    }

    const cities = await this.address.getCities(validateId.data)
    return response.ok({ data: cities })
  }

  async getProvinces({ params, response }: HttpContext) {
    logger.info('Fetching provinces', { params })
    const validateId = z.coerce.number().positive().safeParse(params.id)

    if (!validateId.success) {
      logger.error('Invalid city ID', validateId.error)
      return response.badRequest(validateId.error)
    }

    const cities = await this.address.getProvinces(validateId.data)
    return response.ok({ data: cities })
  }
}
