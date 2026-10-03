import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'purchase_orders'

  async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table.boolean('paid').defaultTo(false)
    })

    this.defer(async (db) => {
      await db.rawQuery(`UPDATE purchase_orders SET paid = true WHERE paid = false`)
    })
  }

  async down() {
    this.schema.alterTable(this.tableName, (table) => {
      table.dropColumn('paid')
    })
  }
}
