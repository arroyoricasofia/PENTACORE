import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'warehouse_scopes'

  async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table.string('role').nullable()
      // Note: Adonis generates timestamps by default on creation if instructed, but since it's an alter, let's verify if they exist
      // If timestamps already exist, adding them here will throw an error, so we will just add the role.
    })
  }

  async down() {
    this.schema.alterTable(this.tableName, (table) => {
      table.dropColumn('role')
    })
  }
}
