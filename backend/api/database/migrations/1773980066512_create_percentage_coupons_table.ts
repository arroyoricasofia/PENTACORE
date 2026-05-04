import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'percentage_coupons'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')
      table.uuid('coupon_id').references('coupons.id').notNullable()
      table.decimal('percentage', 10, 2).notNullable()

      table.timestamp('created_at')
      table.timestamp('updated_at')

      table.index('coupon_id')
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
