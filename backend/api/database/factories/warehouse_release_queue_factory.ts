import factory from '@adonisjs/lucid/factories'
import WarehouseReleaseQueue from '#models/warehouse_release_queue'
import { WarehouseReleaseQueueStatus } from '@pentacore/models'
import { WarehouseFactory } from './warehouse_factory.js'

export const WarehouseReleaseQueueFactory = factory
  .define(WarehouseReleaseQueue, ({ faker }) => {
    return {
      status: faker.helpers.arrayElement(Object.values(WarehouseReleaseQueueStatus)),
      position: faker.number.int({ min: 1, max: 100 }),
    }
  })
  .relation('warehouse', () => WarehouseFactory)
  .build()
