import { BaseSchema } from '@adonisjs/lucid/schema'
import { ItemClass } from '@pentacore/models'

export default class extends BaseSchema {
  protected tableName = 'categories'

  async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table.enu('item_class', Object.values(ItemClass)).notNullable().defaultTo(ItemClass.LIGHT)
    })
  }

  async down() {
    this.schema.alterTable(this.tableName, (table) => {
      table.dropColumn('item_class')
    })
  }
}
