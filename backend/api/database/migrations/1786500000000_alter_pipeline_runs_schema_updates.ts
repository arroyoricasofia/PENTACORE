import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'pipeline_runs'

  async up() {
    this.schema.alterTable(this.tableName, (table) => {
      // Track the exact model version evaluated in this run (e.g. v20260817_033000)
      table.string('model_version', 50).nullable()
      // Drop legacy metrics no longer computed by the quantile-regression pipeline
      table.dropColumn('validation_rmse')
      table.dropColumn('validation_mape')
    })
  }

  async down() {
    this.schema.alterTable(this.tableName, (table) => {
      table.dropColumn('model_version')
      table.double('validation_rmse').nullable()
      table.double('validation_mape').nullable()
    })
  }
}
