import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'pipeline_runs'

  async up() {
    this.schema.alterTable(this.tableName, (table) => {
      // 'refitted_tree_structure' | 'reran_optuna' | 'full_train_scratch'
      table.string('training_type', 50).nullable()
      // Whether this run's model was promoted to active serving
      table.boolean('is_promoted').nullable()
      // 'champion' | 'challenger' | 'archived' | 'rejected'
      table.string('model_role', 30).nullable()
    })
  }

  async down() {
    this.schema.alterTable(this.tableName, (table) => {
      table.dropColumn('training_type')
      table.dropColumn('is_promoted')
      table.dropColumn('model_role')
    })
  }
}
