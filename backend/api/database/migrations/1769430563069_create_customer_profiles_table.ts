import { BaseSchema } from '@adonisjs/lucid/schema'
import { DeliveryMethod, PaymentMethod } from '@pentacore/models'

export default class extends BaseSchema {
  protected tableName = 'customer_profiles'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')
      table.uuid('user_id').notNullable().references('users.id').onDelete('CASCADE')
      table.string('company_name')
      table.enum('default_delivery_method', Object.values(DeliveryMethod))
      table.enum('default_payment_method', Object.values(PaymentMethod))
      table.uuid('default_shipping_address_id').references('addresses.id')
      table.uuid('default_billing_address_id').references('addresses.id')
      table.decimal('wallet_balance', 12, 2).defaultTo(0).notNullable()
      table.string('xendit_customer_id').nullable()
      table.integer('discount').notNullable().defaultTo(0)
      table.text('note').nullable()
      table.uuid('note_updated_by').references('users.id')
      table.timestamp('note_updated_at', { useTz: true })
      table.timestamp('created_at', { useTz: true }).notNullable()
      table.timestamp('updated_at', { useTz: true }).notNullable()

      this.schema.raw(`
      ALTER TABLE ${this.tableName}
      ADD CONSTRAINT discount_range_check
      CHECK (discount >= 0 AND discount <= 100)
    `)

      table.index('user_id')
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
