import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'category_coupons'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')
      table.uuid('coupon_id').references('coupons.id').notNullable()
      table.integer('category_id').references('categories.id').notNullable()
      table.timestamp('created_at')

      table.index(['category_id', 'coupon_id'])
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
