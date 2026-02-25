import { BaseSchema } from '@adonisjs/lucid/schema'

// migration
export default class CreatePhysicalCountVariances extends BaseSchema {
  async up() {
    this.schema.createTable('physical_count_variances', (table) => {
      table.increments('id')
      table
        .uuid('report_id')
        .references('physical_count_reports.id')
        .notNullable()
        .onDelete('CASCADE')
      table.integer('variation_id').unsigned().references('variations.id').notNullable()

      // Opening - system vs counted
      table.integer('opening_snapshot_good').unsigned().defaultTo(0)
      table.integer('opening_snapshot_semi_damaged').unsigned().defaultTo(0)
      table.integer('opening_snapshot_damaged').unsigned().defaultTo(0)
      table.integer('opening_counted_good').unsigned().defaultTo(0)
      table.integer('opening_counted_semi_damaged').unsigned().defaultTo(0)
      table.integer('opening_counted_damaged').unsigned().defaultTo(0)

      // Opening variance
      table.integer('opening_variance_good').defaultTo(0)
      table.integer('opening_variance_semi_damaged').defaultTo(0)
      table.integer('opening_variance_damaged').defaultTo(0)

      // Closing - system vs counted
      table.integer('closing_snapshot_good').unsigned().defaultTo(0)
      table.integer('closing_snapshot_semi_damaged').unsigned().defaultTo(0)
      table.integer('closing_snapshot_damaged').unsigned().defaultTo(0)
      table.integer('closing_counted_good').unsigned().defaultTo(0)
      table.integer('closing_counted_semi_damaged').unsigned().defaultTo(0)
      table.integer('closing_counted_damaged').unsigned().defaultTo(0)

      // Closing variance (signed - can be negative)
      table.integer('closing_variance_good').defaultTo(0)
      table.integer('closing_variance_semi_damaged').defaultTo(0)
      table.integer('closing_variance_damaged').defaultTo(0)

      // Flags
      table.boolean('has_opening_variance').defaultTo(false)
      table.boolean('has_closing_variance').defaultTo(false)
      table.boolean('has_variance').defaultTo(false)
      table.boolean('is_closing_complete').defaultTo(false)

      table.unique(['report_id', 'variation_id'])
      table.index(['report_id', 'has_variance'])
      table.index(['report_id', 'has_opening_variance'])
      table.index(['report_id', 'has_closing_variance'])

      table.timestamp('created_at')
      table.timestamp('updated_at')
    })
  }

  async down() {
    this.schema.dropTable('physical_count_variances')
  }
}
