import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'point_settings'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id').primary()
      table.string('category').notNullable()
      table.integer('base_rule_points').notNullable()
      table.decimal('base_rule_amount', 10, 2).notNullable()
      table.integer('incremental_rule_points').notNullable()
      table.decimal('incremental_rule_amount', 10, 2).notNullable()
      table.string('status').notNullable().defaultTo('active')
      table.timestamp('created_at')
      table.timestamp('updated_at')
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
