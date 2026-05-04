import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'event_coupons'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id').primary()
      table.uuid('event_id').references('events.id').onDelete('CASCADE')
      table.uuid('coupon_id').references('coupons.id').onDelete('CASCADE')
      table.timestamp('created_at')
      table.timestamp('updated_at')

      table.index(['event_id', 'coupon_id'])
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
