import { BaseSchema } from '@adonisjs/lucid/schema'
import { DeliveryMethod, PaymentMethod } from '@pentacore/models'

export default class extends BaseSchema {
  protected tableName = 'customer_profiles'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')
      table.uuid('user_id').notNullable().references('users.id').onDelete('CASCADE')
      table.string('company_name')
      table.integer('billing_address').references('user_addresses.id')
      table.enum('default_delivery_method', Object.values(DeliveryMethod))
      table.enum('default_payment_method', Object.values(PaymentMethod))
      table.timestamp('created_at', { useTz: true }).notNullable()
      table.timestamp('updated_at', { useTz: true }).notNullable()
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
