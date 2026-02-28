import factory from '@adonisjs/lucid/factories'
import StockMovement from '#models/stock_movement'
import { StockMovementReference, StockMovementTransaction, SupplyType } from '@pentacore/models'
import { VariationFactory } from './variation_factory.js'
import { WarehouseFactory } from './warehouse_factory.js'

const supplyTypes = Object.values(SupplyType)
const transactions = Object.values(StockMovementTransaction)
const references = Object.values(StockMovementReference)

export const StockMovementFactory = factory
  .define(StockMovement, ({ faker }) => {
    const previous = faker.number.int({ min: 0, max: 500 })
    const quantity = faker.number.int({ min: 1, max: 100 })
    return {
      supply: faker.helpers.arrayElement(supplyTypes),
      transactionType: faker.helpers.arrayElement(transactions),
      quantity,
      previousQuantity: previous,
      newQuantity: previous + quantity,
      referenceType: faker.helpers.arrayElement(references),
      referenceId: faker.string.uuid(),
    }
  })
  .relation('variation', () => VariationFactory)
  .relation('warehouse', () => WarehouseFactory)
  .build()
