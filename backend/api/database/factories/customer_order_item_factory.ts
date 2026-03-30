import factory from '@adonisjs/lucid/factories'
import CustomerOrderItem from '#models/customer_order_item'
import { VariationFactory } from './variation_factory.js'
import { SupplyType } from '@pentacore/models'

export const CustomerOrderItemFactory = factory
  .define(CustomerOrderItem, ({ faker }) => {
    const quantity = faker.number.int({ min: 1, max: 10 })
    const unitPrice = faker.number.float({ min: 100, max: 5000 })
    const subtotal = quantity * unitPrice

    return {
      supply: faker.helpers.arrayElement(Object.values(SupplyType)),
      quantity,
      releasedQuantity: 0,
      unitPrice: unitPrice.toFixed(2),
      subtotal: subtotal.toFixed(2),
      discountTotal: '0.00',
      totalAmount: subtotal.toFixed(2),
    }
  })
  .relation('variation', () => VariationFactory)
  .build()
