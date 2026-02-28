import factory from '@adonisjs/lucid/factories'
import InventorySnapshot from '#models/inventory_snapshot'
import { InventoryReportTime } from '@pentacore/models'
import { DateTime } from 'luxon'
import { WarehouseFactory } from './warehouse_factory.js'

const reportTimes = Object.values(InventoryReportTime)

export const InventorySnapshotFactory = factory
  .define(InventorySnapshot, ({ faker }) => {
    return {
      snapshotDate: DateTime.fromJSDate(faker.date.recent()),
      time: faker.helpers.arrayElement(reportTimes),
    }
  })
  .relation('warehouse', () => WarehouseFactory)
  .build()
