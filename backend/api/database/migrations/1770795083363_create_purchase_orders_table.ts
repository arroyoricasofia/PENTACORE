import { BaseSchema } from '@adonisjs/lucid/schema'
import { PurchaseOrderType } from '@pentacore/models'

export default class extends BaseSchema {
  protected tableName = 'purchase_orders'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')
      table
        .uuid('inventory_order_id')
        .unsigned()
        .notNullable()
        .references('inventory_orders.id')
        .onDelete('CASCADE')
      table
        .integer('budgeting_id')
        .unsigned()
        .nullable()
        .references('budgetings.id')
        .onDelete('SET NULL')
      table
        .uuid('purchase_requisition_id')
        .notNullable()
        .references('purchase_requisitions.id')
        .onDelete('RESTRICT')
      table.uuid('supplier_id').nullable().references('suppliers.id').onDelete('SET NULL')
      table.enum('type', Object.values(PurchaseOrderType)).notNullable()
      table.integer('pallets').unsigned().defaultTo(0)
      table.timestamp('created_at')
      table.timestamp('updated_at')

      table.index('inventory_order_id')
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
