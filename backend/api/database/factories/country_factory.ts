import factory from '@adonisjs/lucid/factories'
import Country from '#models/country'

export const CountryFactory = factory
  .define(Country, ({ faker }) => {
    return {
      countryCode: faker.location.countryCode('alpha-2'),
      name: faker.location.country(),
      officialName: faker.location.country(),
      phonePrefix: `+${faker.number.int({ min: 1, max: 999 })}`,
      currency: faker.finance.currencyCode(),
    }
  })
  .build()
