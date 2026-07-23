import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'warehouse_scopes'

  async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table.timestamp('expires_at', { useTz: true }).nullable()
      table.timestamp('revoked_at', { useTz: true }).nullable()
      table.uuid('assigned_by').nullable().references('users.id').onDelete('SET NULL')
      table.uuid('revoked_by').nullable().references('users.id').onDelete('SET NULL')
      table.timestamp('expiring_notification_sent_at', { useTz: true }).nullable()
      table.timestamp('expired_notification_sent_at', { useTz: true }).nullable()
      table.timestamp('updated_at', { useTz: true }).nullable()

      table.index(['warehouse_id', 'expires_at'], 'warehouse_scopes_warehouse_expiry_index')
      table.index(['user_id', 'expires_at'], 'warehouse_scopes_user_expiry_index')
    })
  }

  async down() {
    this.schema.alterTable(this.tableName, (table) => {
      table.dropIndex([], 'warehouse_scopes_warehouse_expiry_index')
      table.dropIndex([], 'warehouse_scopes_user_expiry_index')
      table.dropColumns(
        'expires_at',
        'revoked_at',
        'assigned_by',
        'revoked_by',
        'expiring_notification_sent_at',
        'expired_notification_sent_at',
        'updated_at'
      )
    })
  }
}
