import factory from '@adonisjs/lucid/factories'
import CustomerOrder from '#models/customer_order'
import { CustomerOrderItemFactory } from './customer_order_item_factory.js'
import { OrderStatusHistoryFactory } from './order_status_history_factory.js'
import { WarehouseFactory } from './warehouse_factory.js'
import { UserFactory } from './user_factory.js'
import { DeliveryMethod } from '@pentacore/models'

export const CustomerOrderFactory = factory
  .define(CustomerOrder, ({ faker }) => {
    return {
      trackingIdNumber: faker.number.int({ min: 100000, max: 999999 }),
      customerEmail: faker.internet.email(),
      customerPhone: faker.phone.number(),
      shippingAddress: faker.location.streetAddress(),
      billingAddress: faker.location.streetAddress(),
      totalAmount: '0.00',
      subtotal: '0.00',
      discountTotal: '0.00',
      shippingAmount: faker.number.float({ min: 50, max: 500 }).toFixed(2),
      shippingMethod: faker.helpers.arrayElement(Object.values(DeliveryMethod)),
    }
  })
  .relation('items', () => CustomerOrderItemFactory)
  .relation('statusHistory', () => OrderStatusHistoryFactory)
  .relation('warehouse', () => WarehouseFactory)
  .relation('customer', () => UserFactory)
  .build()
