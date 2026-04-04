import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'notifications'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')

      table.uuid('user_id').notNullable().references('users.id').onDelete('CASCADE')

      table.string('title').notNullable()
      table.text('content').notNullable()
      table.string('action_url').nullable()
      table.string('notification_type').nullable()
      table.boolean('is_read').notNullable().defaultTo(false)

      table.timestamp('created_at')
      table.timestamp('updated_at')
      table.timestamp('deleted_at').nullable()
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
