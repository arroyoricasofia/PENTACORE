import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'pipeline_runs'

  async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table.double('validation_wmape').nullable()
      table.double('validation_coverage_rate').nullable()
      table.double('validation_pinball_loss').nullable()
      table.double('validation_rmse').nullable()
      table.double('validation_mape').nullable()
    })
  }

  async down() {
    this.schema.alterTable(this.tableName, (table) => {
      table.dropColumn('validation_wmape')
      table.dropColumn('validation_coverage_rate')
      table.dropColumn('validation_pinball_loss')
      table.dropColumn('validation_rmse')
      table.dropColumn('validation_mape')
    })
  }
}
