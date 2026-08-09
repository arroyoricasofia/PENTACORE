import { BaseSchema } from '@adonisjs/lucid/schema'
import { WalletTransactionType } from '@pentacore/models'

export default class extends BaseSchema {
  protected tableName = 'wallet_transactions'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.uuid('id').primary()
      table.uuid('user_id').notNullable().references('users.id').onDelete('CASCADE')
      table.enum('type', Object.values(WalletTransactionType)).notNullable()
      table.decimal('requested_amount', 12, 2).notNullable()
      table.decimal('approved_amount', 12, 2).notNullable()
      table.decimal('balance_after', 12, 2).notNullable()
      table.string('reference_id').nullable()
      table.text('description').nullable()
      table.timestamp('created_at', { useTz: true }).notNullable()
      table.timestamp('updated_at', { useTz: true }).notNullable()

      table.index('user_id', 'created_at')
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
