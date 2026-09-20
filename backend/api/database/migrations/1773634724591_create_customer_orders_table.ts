import { BaseSchema } from '@adonisjs/lucid/schema'
import { CustomerOrderStatus, DeliveryMethod } from '@pentacore/models'

export default class extends BaseSchema {
  protected tableName = 'customer_orders'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.uuid('id').primary()
      table.increments('tracking_id_number', { primaryKey: false }).notNullable()
      table.uuid('user_id').references('users.id').onDelete('SET NULL')
      table.string('customer_email').nullable()
      table.string('customer_phone').nullable()
      table.string('shipping_address').nullable()
      table.uuid('warehouse_id').references('warehouses.id').notNullable()
      table.string('billing_address').nullable()
      table.decimal('total_amount', 10, 2).notNullable()
      table.boolean('is_payment_approved').notNullable().defaultTo(false)
      table.decimal('subtotal', 10, 2).notNullable()
      table.decimal('discount_total', 10, 2).nullable()
      table.decimal('shipping_amount', 10, 2).nullable()
      table.decimal('vat_amount', 10, 2).nullable().defaultTo(0)
      table.enum('shipping_method', Object.values(DeliveryMethod)).notNullable()
      table.enum('latest_status', Object.values(CustomerOrderStatus)).nullable().defaultTo(null)
      table.integer('customer_coupon_id').references('customer_coupons.id').nullable()
      table.string('coupon_code').nullable()
      table.boolean('is_direct_checkout').notNullable().defaultTo(false)
      table.uuid('agent_id').references('users.id').nullable()

      table.timestamp('created_at')
      table.timestamp('updated_at')

      table.unique(['tracking_id_number'])

      table.index(['created_at', 'user_id'])
      table.index('latest_status', 'idx_customer_orders_latest_status')
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
