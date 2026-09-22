import factory from '@adonisjs/lucid/factories'
import Supplier from '#models/supplier'

export const SupplierFactory = factory
  .define(Supplier, ({ faker }) => {
    return {
      name: faker.company.name(),
      email: faker.internet.email(),
      phoneNumber: faker.helpers.replaceSymbols('0918#######'),
    }
  })
  .build()
