import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'supplier_item_commitments'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.uuid('id').primary().defaultTo(this.db.rawQuery('gen_random_uuid()').knexQuery)
      table.uuid('warehouse_id').notNullable().references('warehouses.id').onDelete('CASCADE')
      table
        .integer('variation_id')
        .unsigned()
        .notNullable()
        .references('variations.id')
        .onDelete('CASCADE')
      table.uuid('supplier_id').notNullable().references('suppliers.id').onDelete('CASCADE')
      table.string('status', 50).notNullable().defaultTo('NOT_CONTACTED')
      table.integer('quantity_promised').nullable()
      table.timestamp('created_at')
      table.timestamp('updated_at')

      table.unique(['warehouse_id', 'variation_id', 'supplier_id'])
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
