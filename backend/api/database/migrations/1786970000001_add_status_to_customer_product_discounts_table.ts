import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'customer_product_discounts'

  async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table.string('status').notNullable().defaultTo('PENDING')
      table.decimal('adjusted_price', 10, 2).nullable()
    })
  }

  async down() {
    // No-op rollback since cleanup normalizes inconsistent data
  }
}
