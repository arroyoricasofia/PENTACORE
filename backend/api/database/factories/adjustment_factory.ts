import factory from '@adonisjs/lucid/factories'
import Adjustment from '#models/adjustment'
import { AdjustmentStatus } from '@pentacore/models'
import { WarehouseFactory } from './warehouse_factory.js'
import { UserFactory } from './user_factory.js'

const statuses = Object.values(AdjustmentStatus)

export const AdjustmentFactory = factory
  .define(Adjustment, ({ faker }) => {
    return {
      reason: faker.lorem.sentence(),
      status: faker.helpers.arrayElement(statuses),
    }
  })
  .relation('warehouse', () => WarehouseFactory)
  .relation('creator', () => UserFactory)
  .relation('completer', () => UserFactory)
  .relation('supervisor', () => UserFactory)
  .build()
