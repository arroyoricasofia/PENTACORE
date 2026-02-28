import factory from '@adonisjs/lucid/factories'
import WarehouseStock from '#models/warehouse_stock'

export const WarehouseStockFactory = factory
  .define(WarehouseStock, ({ faker }) => {
    return {
      isActive: faker.datatype.boolean({ probability: 0.9 }),
      criticalLevel: faker.number.int({ min: 1, max: 10 }),
      lowStockLevel: faker.number.int({ min: 11, max: 30 }),
      reserved: faker.number.int({ min: 0, max: 20 }),
      good: faker.number.int({ min: 0, max: 500 }),
      semiDamaged: faker.number.int({ min: 0, max: 50 }),
      damaged: faker.number.int({ min: 0, max: 20 }),
    }
  })
  .build()
