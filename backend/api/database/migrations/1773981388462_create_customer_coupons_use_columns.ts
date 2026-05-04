import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  async up() {
    this.schema.alterTable('customer_coupons', (table) => {
      table.uuid('order_id').references('customer_orders.id').nullable()
      table.decimal('discount_amount', 10, 2).nullable()

      table.index('order_id')
    })
  }

  async down() {
    this.schema.alterTable('customer_coupons', (table) => {
      table.dropColumns('order_id', 'discount_amount')
    })
  }
}
