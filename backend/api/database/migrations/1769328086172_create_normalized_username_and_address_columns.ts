import { BaseSchema } from '@adonisjs/lucid/schema'
import { WarehouseScope } from '@pentacore/models'

export default class extends BaseSchema {
  async up() {
    this.schema.alterTable('users', (table) => {
      table.string('normalized_username')
      table.timestamp('deleted_at').nullable()
      table.enum('warehouse_scope', Object.values(WarehouseScope)).nullable()
    })
  }

  async down() {
    this.schema.table('users', (table) => {
      table.dropColumn('normalized_username')
    })
  }
}
