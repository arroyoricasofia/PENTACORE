import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'files'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.uuid('id').primary().defaultTo(this.db.rawQuery('gen_random_uuid()').knexQuery)
      table.string('resource_type').notNullable() // FileResourceType enum
      table.text('resource_id').nullable() // polymorphic ID; NULL for pre-upload (refund request images)
      table.string('file_type').notNullable() // FileType enum
      table.text('url').nullable()
      table.string('disk').notNullable().defaultTo('fs')
      table.string('key').nullable()
      table.string('original_filename').nullable()
      table.bigint('size').nullable()
      table.string('checksum').nullable()
      table.string('mime_type').nullable()
      table.enum('visibility', ['public', 'private']).notNullable().defaultTo('public')
      table.uuid('uploaded_by').nullable().references('users.id').onDelete('SET NULL')
      table.integer('sort_order').nullable()
      table.boolean('is_default').nullable()
      table.timestamp('created_at')
      table.timestamp('updated_at')

      table.index(['resource_type', 'resource_id'])
      table.index(['resource_type', 'resource_id', 'file_type'])
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
