import { BaseSchema } from '@adonisjs/lucid/schema'
import { PaymentApprovalStatus } from '@pentacore/models'

export default class extends BaseSchema {
  protected tableName = 'payment_approval_histories'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')
      table.uuid('approval_id').references('payment_approvals.id').notNullable()
      table.enum('status', Object.values(PaymentApprovalStatus)).notNullable()
      table.uuid('decided_by_user_id').nullable().references('users.id').onDelete('SET NULL')
      table.timestamp('decided_at', { useTz: true }).nullable()
      table.text('decision_note').nullable()
      table.text('proof_url').nullable()
      table.timestamp('created_at', { useTz: true }).notNullable()

      table.index(['status', 'created_at'])
      table.index(['approval_id', 'status'])
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
