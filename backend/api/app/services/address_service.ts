import { type AddressDto, type AddressUpdateRequest } from '@pentacore/validators'
import Address from '#models/address'
import logger from '@adonisjs/core/services/logger'

export class AddressService {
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
    const address = await Address.find(id)
    logger.info('fetching address with id', { addressId: id })
    if (!address) {
      throw new Error('Address not found')
    }
    return address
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
