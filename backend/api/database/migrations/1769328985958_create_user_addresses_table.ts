import { BaseSchema } from '@adonisjs/lucid/schema'
import { AddressType } from '@pentacore/models'

export default class extends BaseSchema {
  protected tableName = 'user_addresses'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.uuid('user_id').notNullable().references('users.id').onDelete('CASCADE')
      table
        .integer('address_id')
        .unsigned()
        .notNullable()
        .references('addresses.id')
        .onDelete('CASCADE')
      table.enum('address_type', Object.values(AddressType)).notNullable()
      table.primary(['user_id', 'address_id'])
      table.timestamp('created_at').nullable()
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
