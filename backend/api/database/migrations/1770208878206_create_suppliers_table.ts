import { BaseSchema } from '@adonisjs/lucid/schema'
import { PurchaseOrderType } from '@pentacore/models'

export default class extends BaseSchema {
  protected tableName = 'suppliers'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.uuid('id').primary()
      table.string('name').notNullable()
      table.string('email').nullable()
      table.string('phone_number').nullable()
      table.enum('purchase_type', Object.values(PurchaseOrderType)).notNullable()
      table.uuid('address_id').references('addresses.id').onDelete('SET NULL')
      table.timestamp('created_at')
      table.timestamp('updated_at')
      table.timestamp('deleted_at').nullable()
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
