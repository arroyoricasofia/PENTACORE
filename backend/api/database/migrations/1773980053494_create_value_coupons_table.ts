import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'value_coupons'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')
      table.uuid('coupon_id').references('coupons.id').notNullable()
      table.decimal('value', 10, 2).notNullable()
      table.decimal('increment_required', 10, 2).nullable()
      table.decimal('increment_value', 10, 2).nullable()

      table.timestamp('created_at')
      table.timestamp('updated_at')

      table.index('coupon_id')
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
