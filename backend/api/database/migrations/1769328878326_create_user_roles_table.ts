import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'user_roles'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.uuid('id').primary()
      table.uuid('user_id').notNullable().references('users.id').onDelete('CASCADE')
      table.integer('role_id').notNullable().references('roles.id').onDelete('RESTRICT')
      table.integer('baseline_role_id').nullable().references('roles.id').onDelete('RESTRICT')
      table.uuid('assigned_by').nullable().references('users.id').onDelete('SET NULL')
      table.timestamp('starts_at', { useTz: true }).notNullable().defaultTo(this.now())
      table.timestamp('expires_at', { useTz: true }).nullable()
      table.text('reason').nullable()
      table.timestamp('revoked_at', { useTz: true }).nullable()
      table.uuid('revoked_by').nullable().references('users.id').onDelete('SET NULL')
      table.text('revocation_reason').nullable()
      table.timestamp('expiring_notification_sent_at', { useTz: true }).nullable()
      table.timestamp('expired_notification_sent_at', { useTz: true }).nullable()
      table.timestamp('created_at', { useTz: true }).notNullable().defaultTo(this.now())
      table.timestamp('updated_at', { useTz: true }).notNullable().defaultTo(this.now())

      table.index(['user_id', 'starts_at', 'expires_at'], 'user_roles_active_index')
      table.index(['expires_at'], 'user_roles_expiry_index')
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
