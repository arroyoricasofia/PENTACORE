import { BaseSchema } from '@adonisjs/lucid/schema'
import { AdjustmentStatus } from '@pentacore/models'

export default class extends BaseSchema {
  protected tableName = 'adjustments'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.uuid('id').primary().defaultTo(this.raw('uuid_generate_v4()'))
      table.text('reason').notNullable()
      table.uuid('warehouse_id').notNullable().references('warehouses.id').onDelete('CASCADE')
      table.uuid('created_by').notNullable().references('users.id').onDelete('CASCADE')
      table.uuid('completed_by').notNullable().references('users.id').onDelete('CASCADE')
      table.uuid('warehouse_supervisor').notNullable().references('users.id').onDelete('CASCADE')
      !table.enum('status', Object.values(AdjustmentStatus)).notNullable()
      table.timestamp('created_at')
      table.timestamp('updated_at')
      table.timestamp('deleted_at').nullable()
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
