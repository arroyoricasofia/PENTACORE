import factory from '@adonisjs/lucid/factories'
import Supplier from '#models/supplier'
import { AddressFactory } from './address_factory.js'

export const SupplierFactory = factory
  .define(Supplier, ({ faker }) => {
    return {
      name: faker.company.name(),
      email: faker.internet.email(),
      phoneNumber: faker.phone.number(),
    }
  })
  .relation('address', () => AddressFactory)
  .build()
