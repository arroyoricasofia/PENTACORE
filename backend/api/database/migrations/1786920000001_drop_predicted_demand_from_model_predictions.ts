import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'model_predictions'

  async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table.dropColumn('predicted_demand')
    })
  }

  async down() {
    this.schema.alterTable(this.tableName, (table) => {
      table.double('predicted_demand').nullable().defaultTo(0)
    })
  }
}
