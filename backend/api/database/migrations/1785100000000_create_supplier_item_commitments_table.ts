import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'supplier_stocks'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.uuid('id').primary().defaultTo(this.db.rawQuery('gen_random_uuid()').knexQuery)
      table
        .integer('variation_id')
        .unsigned()
        .notNullable()
        .references('variations.id')
        .onDelete('CASCADE')
      table.uuid('supplier_id').notNullable().references('suppliers.id').onDelete('CASCADE')
      table.string('status', 50).notNullable().defaultTo('NOT_CONTACTED')
      table.decimal('price', 10, 2).nullable()
      table.integer('quantity_promised').nullable()
      table.uuid('updated_by_user_id').nullable().references('users.id').onDelete('SET NULL')
      table.timestamp('created_at')
      table.timestamp('updated_at')

      table.unique(['variation_id', 'supplier_id'])
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
