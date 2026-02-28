import factory from '@adonisjs/lucid/factories'
import InventorySnapshotItem from '#models/inventory_snapshot_item'
import { InventorySnapshotFactory } from './inventory_snapshot_factory.js'
import { VariationFactory } from './variation_factory.js'

export const InventorySnapshotItemFactory = factory
  .define(InventorySnapshotItem, ({ faker }) => {
    return {
      good: faker.number.int({ min: 0, max: 500 }),
      semiDamaged: faker.number.int({ min: 0, max: 50 }),
      damaged: faker.number.int({ min: 0, max: 20 }),
      reserved: faker.number.int({ min: 0, max: 30 }),
      criticalLevel: faker.number.int({ min: 1, max: 10 }),
      lowStockLevel: faker.number.int({ min: 11, max: 30 }),
      isActive: faker.datatype.boolean({ probability: 0.9 }),
    }
  })
  .relation('snapshot', () => InventorySnapshotFactory)
  .relation('variation', () => VariationFactory)
  .build()
