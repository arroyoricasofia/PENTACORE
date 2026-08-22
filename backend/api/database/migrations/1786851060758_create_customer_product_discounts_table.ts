import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'customer_product_discounts'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.uuid('user_id').references('users.id').notNullable()
      table.integer('variation_id').references('variations.id').notNullable()
      table.decimal('price', 10, 2).notNullable()
      table.decimal('adjusted_price', 10, 2).nullable()
      table.string('status').notNullable().defaultTo('PENDING')

      table.primary(['user_id', 'variation_id'])
      table.timestamp('created_at')
      table.timestamp('updated_at')
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
