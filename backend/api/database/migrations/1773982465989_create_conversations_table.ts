import { BaseSchema } from '@adonisjs/lucid/schema'
import { ConversationChannel, ConversationPriority, ConversationStatus } from '@pentacore/models'

export default class extends BaseSchema {
  protected tableName = 'conversations'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.uuid('id').primary().defaultTo(this.db.rawQuery('gen_random_uuid()').knexQuery)
      table.enum('channel', Object.values(ConversationChannel)).notNullable()
      table.uuid('customer_id').references('users.id').nullable()
      table.string('external_sender_id').nullable()
      table.string('external_sender_name').nullable()
      table.string('facebook_page_id').nullable()
      table.string('channel_conversation_id').nullable()
      table.enum('priority', Object.values(ConversationPriority)).defaultTo('normal')
      table.enum('status', Object.values(ConversationStatus)).defaultTo('open')
      table.boolean('is_blocked').defaultTo(false)
      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').notNullable()

      table.index('facebook_page_id')
    })

    this.defer(async () => {
      await this.db.rawQuery(`
        CREATE UNIQUE INDEX unique_facebook_conversation
        ON ${this.tableName} (channel_conversation_id)
        WHERE channel_conversation_id IS NOT NULL
      `)
    })
  }

  async down() {
    this.defer(async () => {
      await this.db.rawQuery(`DROP INDEX IF EXISTS unique_facebook_conversation`)
    })
    this.schema.dropTable(this.tableName)
  }
}
