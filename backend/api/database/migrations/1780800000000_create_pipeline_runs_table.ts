import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'pipeline_runs'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')
      table.timestamp('started_at').notNullable()
      table.timestamp('completed_at').nullable()
      // 'running' | 'success' | 'failed'
      table.string('status', 20).notNullable()
      table.string('model_version', 50).nullable()
      table.string('training_type', 50).nullable()
      table.boolean('is_promoted').nullable()
      table.string('model_role', 30).nullable()
      table.double('validation_wmape').nullable()
      table.double('validation_coverage_rate').nullable()
      table.double('validation_pinball_loss').nullable()
      table.text('error_message').nullable()
      table.timestamp('created_at')
      table.timestamp('updated_at')
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
