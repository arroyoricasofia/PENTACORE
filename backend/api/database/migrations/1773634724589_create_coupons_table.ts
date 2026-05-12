import { BaseSchema } from '@adonisjs/lucid/schema'
import { CouponType } from '@pentacore/models'

export default class extends BaseSchema {
  protected tableName = 'coupons'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.uuid('id').primary()
      table.enum('coupon_type', Object.values(CouponType)).notNullable()
      table.string('code').notNullable()
      table.string('name').notNullable().defaultTo('')
      table.date('validity_start').nullable()
      table.date('validity_end').nullable()
      table.decimal('minimum_purchase_amount', 10, 2).notNullable()
      table.decimal('maximum_discount', 10, 2).nullable()
      table.boolean('is_private').notNullable().defaultTo(false)
      table.integer('total_redemptions').notNullable().defaultTo(0)
      table.decimal('total_savings', 12, 2).notNullable().defaultTo(0)
      table.decimal('revenue_generated', 12, 2).notNullable().defaultTo(0)

      table.timestamp('created_at')
      table.timestamp('updated_at')
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
