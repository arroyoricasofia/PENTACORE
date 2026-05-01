import { DateTime } from 'luxon'
import factory from '@adonisjs/lucid/factories'
import Adjustment from '#models/adjustment'
import { AdjustmentReason, AdjustmentStatus } from '@pentacore/models'
import { WarehouseFactory } from './warehouse_factory.js'
import { UserFactory } from './user_factory.js'

const statuses = Object.values(AdjustmentStatus)
const reasons = Object.values(AdjustmentReason)

export const AdjustmentFactory = factory
  .define(Adjustment, ({ faker }) => {
    return {
      name: `ADJ-${DateTime.now().toFormat('yyyyMMdd-HHmmss')}-${faker.string.alphanumeric(4)}`,
      reason: faker.helpers.arrayElement(reasons),
      status: faker.helpers.arrayElement(statuses),
    }
  })
  .relation('warehouse', () => WarehouseFactory)
  .relation('creator', () => UserFactory)
  .relation('completer', () => UserFactory)
  .relation('supervisor', () => UserFactory)
  .build()
