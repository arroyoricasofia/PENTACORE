import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'pinned_conversations'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.uuid('id').primary().defaultTo(this.db.rawQuery('gen_random_uuid()').knexQuery)
      table.uuid('user_id').notNullable().references('users.id').onDelete('CASCADE')
      table.uuid('conversation_id').notNullable().references('conversations.id').onDelete('CASCADE')
      table.timestamp('created_at', { useTz: true }).notNullable().defaultTo(this.now())

      table.unique(['user_id', 'conversation_id'], 'unique_user_pinned_conversation')
      table.index('user_id')
      table.index('conversation_id')
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
