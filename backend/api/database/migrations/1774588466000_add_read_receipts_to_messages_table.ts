import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'messages'

  async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table.boolean('is_read').notNullable().defaultTo(false)
      table.timestamp('read_at').nullable()

      table.index('is_read')
    })
  }

  async down() {
    this.schema.alterTable(this.tableName, (table) => {
      table.dropColumn('is_read')
      table.dropColumn('read_at')
    })
  }
}
