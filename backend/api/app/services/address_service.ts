import { type AddressDto, type AddressUpdateRequest } from '@pentacore/validators'
import Address from '#models/address'
import logger from '@adonisjs/core/services/logger'
import Country from '#models/country'
import Province from '#models/province'
import City from '#models/city'

export class AddressService {
  async getCountries() {
    logger.info('fetching countries')
    return await Country.all()
  }

  async getCities(countryId: number) {
    logger.info('fetching cities for province', countryId)

    return City.query().where('countryId', countryId)
  }

  async getProvinces(cityId: number) {
    logger.info('fetching provinces for country', cityId)

    return Province.query().where('cityId', cityId)
  }

  async createAddress(request: AddressDto) {
    logger.info(`Creating new address`, { request })
    const address = await Address.create({
      addressLine: request.addressLine,
      cityId: request.city,
      countryId: request.country,
      provinceId: request.province,
    })

    if (!address) {
      throw new Error('Failed to create address')
    }
    logger.info('address created', { addressId: address.id })
    return address
  }

  async fetchAddressById(id: number) {
    logger.info('fetching address with id', { addressId: id })
    return await Address.query()
      .where('id', id)
      .preload('country')
      .preload('province')
      .preload('city')
      .firstOrFail()
  }

  async updateAddress(id: number, request: AddressUpdateRequest) {
    const address = await Address.find(id)
    logger.info('updating address with id', { addressId: id })
    if (!address) {
      throw new Error('Address not found')
    }
    try {
      address.merge({
        addressLine: request.addressLine ?? address.addressLine,
        cityId: request.city ?? address.cityId,
        countryId: request.country ?? address.countryId,
        provinceId: request.province ?? address.provinceId,
      })
      await address.save()
      logger.info('address updated', { addressId: address.id })
      return address
    } catch (error) {
      logger.error('failed to update address', {
        addressId: id,
        error: error instanceof Error ? error.message : 'unknown error',
      })
      throw new Error('Failed to update address')
    }
  }
}
