import { BaseSchema } from '@adonisjs/lucid/schema'
import { PurchaseOrderType, PurchaseRequisitionStatus } from '@pentacore/models'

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
      table.uuid('supplier_id').nullable().references('suppliers.id').onDelete('SET NULL')
      table.enum('type', Object.values(PurchaseOrderType)).notNullable()
      table.integer('pallets').unsigned().nullable()
      table.decimal('total_amount', 14, 2).notNullable().defaultTo(0)
      table.timestamp('created_at')
      table.timestamp('updated_at')

      table.index(['status', 'created_at'])
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
