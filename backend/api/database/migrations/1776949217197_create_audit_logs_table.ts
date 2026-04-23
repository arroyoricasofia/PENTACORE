import { BaseSchema } from '@adonisjs/lucid/schema'
import { UserType } from '@pentacore/models'

export default class extends BaseSchema {
  protected tableName = 'audit_logs'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')
      table.string('event').notNullable() // e.g. 'order.created'
      table.string('auditable_type').notNullable() // e.g. 'Order'
      table.bigInteger('auditable_id').unsigned()
      table.uuid('actor_id').unsigned().nullable() // null = system
      table.enum('actor_type', Object.values(UserType)).nullable()
      table.jsonb('old_values').nullable()
      table.jsonb('new_values').nullable()
      table.string('ip_address').nullable()
      table.text('user_agent').nullable()
      table.timestamp('created_at')
      table.timestamp('updated_at')
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
