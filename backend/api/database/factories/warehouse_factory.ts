import factory from '@adonisjs/lucid/factories'
import Warehouse from '#models/warehouse'

export const WarehouseFactory = factory
  .define(Warehouse, ({ faker }) => {
    return {
      name: faker.company.name() + ' Warehouse',
      isActive: faker.datatype.boolean({ probability: 0.9 }),
    }
  })
  .build()
