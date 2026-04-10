import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'purchase_requisition_items'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')
      table
        .uuid('purchase_requisition_id')
        .notNullable()
        .references('purchase_requisitions.id')
        .onDelete('CASCADE')
      table
        .integer('variation_id')
        .unsigned()
        .notNullable()
        .references('variations.id')
        .onDelete('RESTRICT')
      table.integer('amount').notNullable()

      table.timestamp('created_at')
      table.timestamp('updated_at')
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
