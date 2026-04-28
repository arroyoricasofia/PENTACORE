import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'coupons'

  async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table.string('status').notNullable().defaultTo('ACTIVE')
      table.boolean('redemption_per_user').notNullable().defaultTo(false)
      table.boolean('total_redemptions_allowed').notNullable().defaultTo(false)
    })
  }

  async down() {
    this.schema.alterTable(this.tableName, (table) => {
      table.dropColumn('status')
      table.dropColumn('redemption_per_user')
      table.dropColumn('total_redemptions_allowed')
    })
  }
}
