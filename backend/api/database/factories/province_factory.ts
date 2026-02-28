import factory from '@adonisjs/lucid/factories'
import Province from '#models/province'
import { CityFactory } from './city_factory.js'

export const ProvinceFactory = factory
  .define(Province, ({ faker }) => {
    return {
      provinceName: faker.location.state(),
      postalCode: faker.location.zipCode(),
    }
  })
  .relation('city', () => CityFactory)
  .build()
