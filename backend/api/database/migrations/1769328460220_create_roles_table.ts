import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'roles'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')
      table.string('role_name').notNullable().unique()
      table.timestamp('created_at', { useTz: true }).notNullable()

      table.unique(['role_name'])
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
