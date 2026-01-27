import { BaseSchema } from '@adonisjs/lucid/schema'
import { CategoryAttributeAssignment } from '@pentacore/models'

export default class extends BaseSchema {
  protected tableName = 'category_attributes'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.integer('category_id').unsigned().references('categories.id').onDelete('CASCADE')
      table.integer('attribute_id').unsigned().references('attributes.id').onDelete('CASCADE')
      table.enum('assignment', Object.values(CategoryAttributeAssignment)).notNullable()
      table.timestamp('created_at')
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
