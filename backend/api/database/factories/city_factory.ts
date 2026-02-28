import factory from '@adonisjs/lucid/factories'
import City from '#models/city'
import { CountryFactory } from './country_factory.js'

export const CityFactory = factory
  .define(City, ({ faker }) => {
    return {
      cityName: faker.location.city(),
    }
  })
  .relation('country', () => CountryFactory)
  .build()
