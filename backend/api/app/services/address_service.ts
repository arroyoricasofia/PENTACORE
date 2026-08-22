import { type AddressDto, type AddressUpdateRequest } from '@pentacore/validators'
import Address from '#models/address'
import logger from '@adonisjs/core/services/logger'
import Country from '#models/country'
import PsgcProvince from '#models/psgc_province'
import PsgcCityMunicipality from '#models/psgc_city_municipality'
import AuditService from '#services/audit_service'
import type User from '#models/user'
import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import cache from '@adonisjs/cache/services/main'

@inject()
export class AddressService {
  constructor(protected audit: AuditService) {}

  async getCountries() {
    return cache.getOrSet({
      key: 'psgc_countries',
      factory: async () => {
        logger.info('Fetching countries from database')
        return await Country.all()
      },
      ttl: '24h',
    })
  }

  private async resolveDefaultCountryId(countryId?: number): Promise<number> {
    if (countryId) {
      return countryId
    }

    const philippines = await Country.query()
      .whereRaw('LOWER(country_code) = ?', ['ph'])
      .orWhereRaw('LOWER(name) = ?', ['philippines'])
      .first()

    if (!philippines) {
      throw new Error('Default country Philippines is not configured')
    }

    return philippines.id
  }

  async createAddress(request: AddressDto, actor?: User, ctx?: HttpContext) {
    logger.info('Creating new address', { request })
    const countryId = await this.resolveDefaultCountryId(request.countryId)

    const address = await Address.create({
      userId: request.userId,
      countryId,
      addressLine: request.addressLine,
      province: request.province ?? null,
      provinceCode: request.provinceCode ?? null,
      cityMunicipality: request.cityMunicipality ?? '',
      cityMunicipalityCode: request.cityMunicipalityCode ?? null,
      barangay: request.barangay,
      barangayCode: request.barangayCode,
      postalCode: request.postalCode,
    })

    if (!address) {
      throw new Error('Failed to create address')
    }
    logger.info('address created', { addressId: address.id })

    if (actor) {
      await this.audit.log(actor, {
        event: 'address.created',
        auditableType: 'Address',
        auditableId: address.id,
        newValues: address.toJSON(),
        ctx,
      })
    }

    return address
  }

  async fetchAddressById(id: number) {
    logger.info('fetching address with id', { addressId: id })
    return await Address.query().where('id', id).preload('country').firstOrFail()
  }

  async updateAddress(id: string, request: AddressUpdateRequest, actor?: User, ctx?: HttpContext) {
    const address = await Address.find(id)
    logger.info('updating address with id', { addressId: id })
    if (!address) {
      throw new Error('Address not found')
    }

    const oldValues = address.toJSON()
    try {
      address.merge({
        countryId: request.countryId ?? address.countryId,
        addressLine: request.addressLine ?? address.addressLine,
        province: request.province ?? address.province,
        provinceCode: request.provinceCode ?? address.provinceCode,
        cityMunicipality: request.cityMunicipality ?? address.cityMunicipality,
        cityMunicipalityCode: request.cityMunicipalityCode ?? address.cityMunicipalityCode,
        barangay: request.barangay ?? address.barangay,
        barangayCode: request.barangayCode ?? address.barangayCode,
        postalCode: request.postalCode ?? address.postalCode,
      })
      await address.save()
      logger.info('address updated', { addressId: address.id })

      if (actor) {
        await this.audit.log(actor, {
          event: 'address.updated',
          auditableType: 'Address',
          auditableId: address.id,
          oldValues,
          newValues: address.toJSON(),
          ctx,
        })
      }

      return address
    } catch (error) {
      logger.error('failed to update address', {
        addressId: id,
        error: error instanceof Error ? error.message : 'unknown error',
      })
      throw new Error('Failed to update address')
    }
  }

  async deleteAddress(id: string, actor?: User, ctx?: HttpContext) {
    const address = await Address.findOrFail(id)
    const oldValues = address.toJSON()
    await address.delete()
    logger.info('address deleted', { addressId: id })

    if (actor) {
      await this.audit.log(actor, {
        event: 'address.deleted',
        auditableType: 'Address',
        auditableId: id,
        oldValues,
        ctx,
      })
    }
  }

  async getProvinces() {
    return cache.getOrSet({
      key: 'psgc_provinces',
      factory: async () => {
        logger.info('Fetching provinces from database')
        return await PsgcProvince.query().orderBy('name', 'asc')
      },
      ttl: '24h',
    })
  }

  async getCitiesMunicipalities(provinceCode?: string) {
    const cacheKey = provinceCode ? `psgc_cities_${provinceCode}` : 'psgc_cities_all'
    return cache.getOrSet({
      key: cacheKey,
      factory: async () => {
        logger.info('Fetching cities/municipalities from database', { provinceCode })
        const query = PsgcCityMunicipality.query().orderBy('name', 'asc')
        if (provinceCode) {
          query.where('province_code', provinceCode)
        }
        return await query
      },
      ttl: '24h',
    })
  }
}
