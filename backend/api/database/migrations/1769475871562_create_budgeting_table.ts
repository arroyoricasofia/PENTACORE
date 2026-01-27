import { BaseSchema } from '@adonisjs/lucid/schema'
import { BudgetingCategory, BudgetingType, BudgetingValueType } from '@pentacore/models'

export default class extends BaseSchema {
  protected tableName = 'budgeting'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')
      table.string('name').notNullable()
      table.decimal('amount', 14, 2)
      table.enum('category', Object.values(BudgetingCategory)).notNullable()
      table.enum('value_type', Object.values(BudgetingValueType)).notNullable()
      table.enum('type', Object.values(BudgetingType)).notNullable()
      table.decimal('min_value', 14, 2)
      table.decimal('max_value', 14, 2)
      table.timestamp('created_at')
      table.timestamp('updated_at')
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
