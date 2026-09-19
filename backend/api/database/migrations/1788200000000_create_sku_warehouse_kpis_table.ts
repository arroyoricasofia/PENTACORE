import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'sku_warehouse_kpis'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')
      table.uuid('warehouse_id').notNullable().references('warehouses.id').onDelete('CASCADE')
      table
        .integer('variation_id')
        .unsigned()
        .notNullable()
        .references('variations.id')
        .onDelete('CASCADE')
      table.date('snapshot_date').notNullable()
      table.integer('inventory_position').notNullable().defaultTo(0)
      table.integer('on_hand_available').notNullable().defaultTo(0)
      table.integer('on_order_confirmed').notNullable().defaultTo(0)
      table.integer('total_next_4wk_demand').notNullable().defaultTo(0)
      table.decimal('cogs_90d', 14, 2).notNullable().defaultTo(0)
      table.decimal('avg_inventory', 14, 2).notNullable().defaultTo(0)
      table.decimal('sku_turnover_90d', 14, 4).nullable()
      table.decimal('sku_days_of_supply', 14, 2).nullable()
      table.boolean('sku_turnover_is_complete').notNullable().defaultTo(false)
      table.decimal('demand_mean_12w', 14, 4).notNullable().defaultTo(0)
      table.decimal('demand_stddev_12w', 14, 4).notNullable().defaultTo(0)
      table.decimal('cv_12w', 14, 4).notNullable().defaultTo(0)
      table.string('abc_class', 1).notNullable().defaultTo('C')
      table.string('xyz_class', 1).notNullable().defaultTo('X')
      table.string('abcxyz', 2).notNullable().defaultTo('CX')
      table.integer('abcxyz_delta').notNullable().defaultTo(0)
      table.integer('base_risk').notNullable().defaultTo(0)
      table.string('base_direction', 16).notNullable().defaultTo('neutral')
      table.integer('turnover_adjustment').notNullable().defaultTo(0)
      table.integer('raw_risk').notNullable().defaultTo(0)
      table.integer('final_risk').notNullable().defaultTo(0)
      table.string('displayed_badge', 32).notNullable().defaultTo('Stable')
      table.timestamp('last_computed_at').notNullable()
      table.timestamps(true, true)

      table.unique(['warehouse_id', 'variation_id', 'snapshot_date'])
      table.index(['warehouse_id', 'snapshot_date'])
      table.index(['warehouse_id', 'abcxyz'])
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
