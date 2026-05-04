import { BaseSchema } from '@adonisjs/lucid/schema'
import { AdjustmentReason, AdjustmentStatus } from '@pentacore/models'

export default class extends BaseSchema {
  protected tableName = 'adjustments'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.uuid('id').primary().notNullable()
      table.string('name').notNullable().unique().index()
      table.uuid('warehouse_id').references('warehouses.id').onDelete('CASCADE')
      table.uuid('created_by').notNullable().references('users.id').onDelete('CASCADE')
      table.uuid('completed_by').references('users.id').onDelete('SET NULL')
      table.uuid('warehouse_supervisor').notNullable().references('users.id').onDelete('CASCADE')
      table.enum('reason', Object.values(AdjustmentReason)).notNullable()
      table.text('details').nullable()
      table.enum('status', Object.values(AdjustmentStatus)).notNullable()
      table.timestamp('created_at')
      table.timestamp('updated_at')
      table.timestamp('deleted_at').nullable()

      table.index('created_at')
      table.index('warehouse_id')
      table.index('status')
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
