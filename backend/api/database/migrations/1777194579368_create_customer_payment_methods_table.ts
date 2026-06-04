import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'customer_payment_methods'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')
      table.uuid('user_id').notNullable().references('users.id').onDelete('CASCADE')
      table.string('xendit_customer_id').notNullable()
      table.string('xendit_payment_method_id').notNullable().unique()
      table.string('type').notNullable()
      table.string('channel_code').nullable()
      table.string('status').notNullable()
      table.string('display_name').nullable()
      table.string('masked_account').nullable()
      table.boolean('is_default').notNullable().defaultTo(false)
      table.jsonb('actions').nullable()
      table.jsonb('metadata').nullable()
      table.timestamp('activated_at', { useTz: true }).nullable()
      table.timestamp('created_at', { useTz: true }).notNullable()
      table.timestamp('updated_at', { useTz: true }).notNullable()

      table.index(['user_id', 'status'])
      table.index(['xendit_customer_id'])
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
