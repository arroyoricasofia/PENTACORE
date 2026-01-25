import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {

  async up() {
    this.schema.alterTable('users', (table) => {
      table.string('normalized_username')
    })
  }

  async down() {
    this.schema.table('users', (table) => {
      table.dropColumn('normalized_username')
    })
  }
}
