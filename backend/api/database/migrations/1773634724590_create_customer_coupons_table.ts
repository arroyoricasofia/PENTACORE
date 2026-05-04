import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'customer_coupons'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')
      table.uuid('customer_id').references('users.id').notNullable()
      table.uuid('coupon_id').references('coupons.id').notNullable()
      table.boolean('is_active').notNullable()
      table.date('expires_at').notNullable()

      table.timestamp('created_at')
      table.timestamp('updated_at')

      table.index(['customer_id', 'coupon_id'])
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
