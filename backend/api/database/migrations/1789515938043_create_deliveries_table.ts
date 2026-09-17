import { BaseSchema } from '@adonisjs/lucid/schema'
import { DeliveryStatus } from '@pentacore/models'

export default class extends BaseSchema {
  protected tableName = 'deliveries'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')
      table.uuid('release_id').references('release_forms.id').notNullable()
      table.enum('status', Object.values(DeliveryStatus)).notNullable()
      table.string('note').nullable()
      table.string('plate').nullable()
      table.string('courier').nullable()
      table.timestamp('created_at')
      table.timestamp('updated_at')
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
