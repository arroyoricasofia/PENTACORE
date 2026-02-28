import factory from '@adonisjs/lucid/factories'
import InventoryOrderItem from '#models/inventory_order_item'
import { SupplyType } from '@pentacore/models'
import { InventoryOrderFactory } from './inventory_order_factory.js'
import { VariationFactory } from './variation_factory.js'

const supplyTypes = Object.values(SupplyType)

export const InventoryOrderItemFactory = factory
  .define(InventoryOrderItem, ({ faker }) => {
    const expected = faker.number.int({ min: 10, max: 200 })
    const received = faker.number.int({ min: 0, max: expected })
    return {
      expectedAmount: expected,
      supply: faker.helpers.arrayElement(supplyTypes),
      received,
      receivedDamaged: faker.number.int({ min: 0, max: 10 }),
      receivedSemiDamaged: faker.number.int({ min: 0, max: 10 }),
    }
  })
  .relation('inventoryOrder', () => InventoryOrderFactory)
  .relation('variation', () => VariationFactory)
  .build()
