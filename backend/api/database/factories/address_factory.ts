import factory from '@adonisjs/lucid/factories'
import Address from '#models/address'
import { CountryFactory } from './country_factory.js'
import { CityFactory } from './city_factory.js'
import { ProvinceFactory } from './province_factory.js'

export const AddressFactory = factory
  .define(Address, ({ faker }) => {
    return {
      addressLine: faker.location.streetAddress(),
    }
  })
  .relation('country', () => CountryFactory)
  .relation('city', () => CityFactory)
  .relation('province', () => ProvinceFactory)
  .build()
