import { BaseSchema } from '@adonisjs/lucid/schema'
import {
  PaymentApprovalStatus,
  PaymentApprovalType,
  PaymentChannel,
  PaymentDestination,
} from '@pentacore/models'

export default class extends BaseSchema {
  protected tableName = 'payment_approvals'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.uuid('id').primary()
      table.enum('target_type', Object.values(PaymentApprovalType)).notNullable()
      table.string('target_id').notNullable()
      table.enum('status', Object.values(PaymentApprovalStatus)).notNullable()
      table.uuid('requested_by_user_id').nullable().references('users.id').onDelete('SET NULL')
      table.enum('channel', Object.values(PaymentChannel)).notNullable()
      table.enum('destination', Object.values(PaymentDestination)).notNullable()
      table.decimal('amount', 12, 2).nullable()

      // Xendit
      table.string('payment_method').nullable()
      table.string('source').nullable()
      table.string('xendit_payment_id').nullable()
      table.string('xendit_reference_id').nullable()
      table.timestamp('created_at', { useTz: true }).notNullable()
      table.timestamp('updated_at', { useTz: true }).notNullable()

      table.unique(['target_type', 'target_id'])
      table.index(['status', 'created_at'])
      table.index(['target_type', 'status'])
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
