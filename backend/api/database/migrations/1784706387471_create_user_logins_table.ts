import { BaseSchema } from '@adonisjs/lucid/schema'
import { UserLoginStatus } from '@pentacore/models'

export default class extends BaseSchema {
  protected tableName = 'user_logins'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.uuid('id').primary().defaultTo(this.raw('gen_random_uuid()'))

      table.uuid('user_id').references('id').inTable('users').onDelete('SET NULL').nullable()

      table.enum('status', Object.values(UserLoginStatus)).notNullable()
      table.string('failure_reason').nullable()

      table.specificType('ip_address', 'inet').notNullable()
      table.text('user_agent').nullable()
      table.string('device_fingerprint').nullable()

      table.boolean('is_new_ip').defaultTo(false)
      table.boolean('is_new_device').defaultTo(false)

      table.string('session_id').nullable()

      table.timestamp('created_at').notNullable()
    })

    this.schema.raw(
      `CREATE INDEX idx_user_logins_user_created ON ${this.tableName} (user_id, created_at DESC)`
    )
    this.schema.raw(`CREATE INDEX idx_user_logins_ip ON ${this.tableName} (ip_address)`)
  }
  async down() {
    this.schema.dropTable(this.tableName)
  }
}
