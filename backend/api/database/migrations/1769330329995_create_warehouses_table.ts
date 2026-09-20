import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'warehouses'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.uuid('id').primary()
      table.string('name').notNullable().unique()
      table.uuid('address_id').references('addresses.id').onDelete('CASCADE')
      table.string('store_id', 50).nullable().unique()
      table.boolean('is_active').defaultTo(true)
      table.boolean('is_default').defaultTo(false)
      table.timestamp('created_at')
      table.timestamp('updated_at')
      table.timestamp('deleted_at').nullable()
    })

    this.schema.raw(`
      CREATE UNIQUE INDEX unique_default_per_table
      ON ${this.tableName} (is_default)
      WHERE is_default = true
`)
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
