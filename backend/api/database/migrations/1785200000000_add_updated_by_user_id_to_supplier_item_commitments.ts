import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'supplier_item_commitments'

  async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table.uuid('updated_by_user_id').nullable().references('users.id').onDelete('SET NULL')
    })
  }

  async down() {
    this.schema.alterTable(this.tableName, (table) => {
      table.dropColumn('updated_by_user_id')
    })
  }
}
