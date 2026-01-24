import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'o_auth_providers'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.uuid('id').primary().defaultTo(this.raw('uuid_generate_v4()'))
      table.uuid('user_id').references('users.id').onDelete('CASCADE').notNullable()
      table.string('provider').notNullable()
      table.string('provider_id').notNullable()
      table.boolean('is_email_verified').notNullable()
      table.string('name').nullable()
      table.text('avatar_url').nullable()
      table.text('scopes').nullable()
      table.text('access_token').notNullable()
      table.text('refresh_token').nullable()
      table.timestamp('last_used_at', { useTz: true }).nullable()
      table.timestamp('revoked_at', { useTz: true }).nullable()
      table.timestamp('expires_at', { useTz: true }).nullable()
      table.timestamp('created_at', { useTz: true }).notNullable()
      table.timestamp('updated_at', { useTz: true }).notNullable()

      table.unique(['provider', 'provider_id'])
      table.unique(['user_id', 'provider'])

      table.check('expires_at IS NULL OR expires_at > created_at')
      table.check('revoked_at IS NULL OR revoked_at >= created_at')
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
