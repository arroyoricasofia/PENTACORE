import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'cart_items'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')
      table.integer('variation_id').notNullable().references('variations.id').onDelete('CASCADE')
      table.uuid('user_id').notNullable().references('users.id').onDelete('CASCADE')
      table.integer('quantity').unsigned().notNullable().defaultTo(1)
      table.boolean('checked').notNullable().defaultTo(true)
      table.timestamp('created_at')
      table.timestamp('updated_at')

      table.unique(['user_id', 'variation_id'])

      table.index(['user_id', 'variation_id'])
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
