import { BaseSeeder } from '@adonisjs/lucid/seeders'
import { CustomerOrderFactory } from '#database/factories/customer_order_factory'
import { CustomerOrderItemFactory } from '#database/factories/customer_order_item_factory'
import { OrderStatusHistoryFactory } from '#database/factories/order_status_history_factory'
import User from '#models/user'
import Variation from '#models/variation'
import Warehouse from '#models/warehouse'
import { CustomerOrderStatus } from '@pentacore/models'
import { DateTime } from 'luxon'

export default class SalesDataSeeder extends BaseSeeder {
  async run() {
    const customers = await User.query().where('user_type', 'customer')
    const variations = await Variation.all()
    const warehouses = await Warehouse.all()

    if (customers.length === 0 || variations.length === 0 || warehouses.length === 0) {
      console.log('Skipping SalesDataSeeder: Missing customers, variations, or warehouses.')
      return
    }

    // Assign buying prices to variations if they are null or 0
    for (const variation of variations) {
      if (!variation.buyingPrice || variation.buyingPrice === 0) {
        // Set buying price to a realistic margin (65% - 85% of price)
        const margin = 0.65 + Math.random() * 0.2
        const price = variation.price || 1000
        variation.buyingPrice = Number.parseFloat((price * margin).toFixed(2))
        await variation.save()
      }
    }

    const statuses = [CustomerOrderStatus.COMPLETED, CustomerOrderStatus.DELIVERED]

    for (let i = 0; i < 1000; i++) {
      const customer = customers[Math.floor(Math.random() * customers.length)]
      const warehouse = warehouses[Math.floor(Math.random() * warehouses.length)]
      const randomDaysAgo = Math.floor(Math.random() * 365)
      const createdAt = DateTime.now()
        .minus({ days: randomDaysAgo })
        .set({
          hour: Math.floor(Math.random() * 24),
          minute: Math.floor(Math.random() * 60),
        })

      const order = await CustomerOrderFactory.merge({
        userId: customer.id,
        warehouseId: warehouse.id,
        createdAt: createdAt,
        updatedAt: createdAt,
      }).create()

      const itemCount = Math.floor(Math.random() * 5) + 1
      let orderSubtotal = 0

      for (let j = 0; j < itemCount; j++) {
        const variation = variations[Math.floor(Math.random() * variations.length)]
        const quantity = Math.floor(Math.random() * 5) + 1
        const unitPrice = variation.price || 500
        const itemTotal = quantity * unitPrice

        await CustomerOrderItemFactory.merge({
          orderId: order.id,
          variationId: variation.id,
          quantity,
          unitPrice: unitPrice.toFixed(2),
          subtotal: itemTotal.toFixed(2),
          totalAmount: itemTotal.toFixed(2),
          createdAt: createdAt,
          updatedAt: createdAt,
        }).create()

        orderSubtotal += itemTotal
      }

      order.subtotal = orderSubtotal.toFixed(2)
      order.totalAmount = (orderSubtotal + Number.parseFloat(order.shippingAmount || '0')).toFixed(
        2
      )
      await order.save()

      await OrderStatusHistoryFactory.merge({
        orderId: order.id,
        status: statuses[Math.floor(Math.random() * statuses.length)],
        createdAt: createdAt.plus({ minutes: 30 }),
      }).create()
    }

    console.log('SalesDataSeeder: Variations updated and 100 orders generated successfully.')
  }
}
