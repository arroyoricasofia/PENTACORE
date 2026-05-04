import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'events'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.uuid('id').primary()
      table.string('name').notNullable()
      table.string('status').notNullable().defaultTo('active')
      table.timestamp('promotion_start').notNullable()
      table.timestamp('promotion_end').notNullable()
      table.timestamp('event_start').notNullable()
      table.timestamp('event_end').notNullable()
      table.text('banner_urls').nullable()
      table.timestamp('created_at')
      table.timestamp('updated_at')

      table.index(['status', 'created_at'])
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
