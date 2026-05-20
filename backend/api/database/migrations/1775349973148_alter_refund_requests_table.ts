import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'refund_requests'

  async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table.string('notes').nullable()
      table.jsonb('images').nullable()
    })
  }

  async down() {
    this.schema.alterTable(this.tableName, (table) => {
      table.dropColumn('notes')
      table.dropColumn('images')
    })
  }
}
