import { BaseSchema } from '@adonisjs/lucid/schema'
import { BudgetingCategory, BudgetingType, BudgetingValueType } from '@pentacore/models'

export default class extends BaseSchema {
  protected tableName = 'budgetings'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')
      table.string('name').notNullable()
      table.float('amount').nullable()
      table.enum('category', Object.values(BudgetingCategory)).notNullable()
      table.enum('type', Object.values(BudgetingType)).notNullable()
      table.enum('value', Object.values(BudgetingValueType)).notNullable()
      table.text('description').nullable()
      table.float('min_value').nullable()
      table.float('max_value').nullable()
      table.timestamp('created_at')
      table.timestamp('updated_at')
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
