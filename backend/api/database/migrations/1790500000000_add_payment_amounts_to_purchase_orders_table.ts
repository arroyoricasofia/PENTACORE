import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'purchase_orders'

  async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table.decimal('paid_amount', 12, 2).nullable()
      table.decimal('credit_amount', 12, 2).defaultTo(0)
    })

    this.defer(async (db) => {
      // Backfill existing paid purchase orders with their requisition total amount if available
      await db.rawQuery(`
        UPDATE purchase_orders po
        SET paid_amount = pr.total_amount
        FROM purchase_requisitions pr
        WHERE po.purchase_requisition_id = pr.id
          AND po.paid = true
          AND po.paid_amount IS NULL
          AND pr.total_amount IS NOT NULL
      `)
    })
  }

  async down() {
    this.schema.alterTable(this.tableName, (table) => {
      table.dropColumn('paid_amount')
      table.dropColumn('credit_amount')
    })
  }
}
