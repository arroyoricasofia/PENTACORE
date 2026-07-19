import { BaseSchema } from '@adonisjs/lucid/schema'
import { PurchaseRequisitionStatus } from '@pentacore/models'

export default class extends BaseSchema {
  protected tableName = 'purchase_requisitions'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.uuid('id').primary()
      table.string('name').unique()
      table.uuid('warehouse_id').nullable().references('warehouses.id').onDelete('CASCADE')

      table.uuid('created_by').notNullable().references('users.id').onDelete('CASCADE')
      table.text('note').nullable()
      table
        .enum('status', Object.values(PurchaseRequisitionStatus))
        .notNullable()
        .defaultTo(PurchaseRequisitionStatus.PENDING)
      table.integer('expected_pallets').unsigned().nullable()
      table.timestamp('created_at')
      table.timestamp('updated_at')

      table.index(['status', 'created_at'])
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
