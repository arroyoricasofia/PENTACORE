import { BaseSchema } from '@adonisjs/lucid/schema'
import { MessageDirection } from '@pentacore/models'

export default class extends BaseSchema {
  protected tableName = 'messages'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.uuid('id').primary().defaultTo(this.db.rawQuery('gen_random_uuid()').knexQuery)
      table.uuid('conversation_id').references('conversations.id').notNullable()
      table.uuid('sender_id').references('users.id').nullable()
      table.string('external_sender_id').nullable()
      table.text('body').nullable()
      table.enum('direction', Object.values(MessageDirection)).notNullable()
      table.string('channel_message_id').nullable()
      table.timestamp('created_at').notNullable()

      table.index('conversation_id')
    })

    this.defer(async () => {
      await this.db.rawQuery(`
      CREATE UNIQUE INDEX unique_channel_message
      ON ${this.tableName} (channel_message_id)
      WHERE channel_message_id IS NOT NULL
    `)
    })
  }

  async down() {
    this.defer(async () => {
      await this.db.rawQuery(`DROP INDEX IF EXISTS unique_channel_message`)
    })
    this.schema.dropTable(this.tableName)
  }
}
