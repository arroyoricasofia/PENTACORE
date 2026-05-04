import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'attachments'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.uuid('id').primary().defaultTo(this.db.rawQuery('gen_random_uuid()').knexQuery)
      table.uuid('message_id').references('messages.id').notNullable().onDelete('CASCADE')
      table.text('url').notNullable()
      table.timestamp('uploaded_at').notNullable()

      table.index('message_id')
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
