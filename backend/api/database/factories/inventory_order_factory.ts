import factory from '@adonisjs/lucid/factories'
import InventoryOrder from '#models/inventory_order'
import { InventoryOrderStatus, InventoryOrderType } from '@pentacore/models'
import { WarehouseFactory } from './warehouse_factory.js'
import { DateTime } from 'luxon'

const statuses = Object.values(InventoryOrderStatus)
const types = Object.values(InventoryOrderType)

export const InventoryOrderFactory = factory
  .define(InventoryOrder, ({ faker }) => {
    return {
      type: faker.helpers.arrayElement(types),
      status: faker.helpers.arrayElement(statuses),
      expectedDeliveryDate: faker.date.future(),
      completedAt: faker.datatype.boolean() ? DateTime.fromJSDate(faker.date.recent()) : null,
      note: faker.datatype.boolean() ? faker.lorem.sentence() : null,
    }
  })
  .relation('warehouse', () => WarehouseFactory)
  .build()
