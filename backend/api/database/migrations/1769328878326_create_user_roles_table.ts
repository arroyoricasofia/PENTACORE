import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'user_roles'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.uuid('user_id').notNullable().references('users.id').onDelete('CASCADE')
      table.integer('role_id').notNullable().references('roles.id').onDelete('CASCADE')
      table.primary(['user_id', 'role_id'])
      table.timestamp('created_at').nullable()
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
