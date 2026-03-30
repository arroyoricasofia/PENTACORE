import factory from '@adonisjs/lucid/factories'
import OrderStatusHistory from '#models/order_status_history'
import { CustomerOrderStatus } from '@pentacore/models'

export const OrderStatusHistoryFactory = factory
  .define(OrderStatusHistory, ({ faker }) => {
    return {
      status: faker.helpers.arrayElement(Object.values(CustomerOrderStatus)),
    }
  })
  .build()
