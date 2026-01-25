import { BaseSchema } from '@adonisjs/lucid/schema'
import { ProviderName } from '@pentacore/models'

export default class extends BaseSchema {
  protected tableName = 'o_auth_providers'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.uuid('id').primary().defaultTo(this.raw('uuid_generate_v4()'))
      table.uuid('user_id').references('users.id').onDelete('CASCADE').notNullable()
      table.string('user_provider_id').notNullable()
      table.enum('provider_name', Object.values(ProviderName)).notNullable()
      table.boolean('is_email_verified').notNullable()
      table.string('name').nullable()
      table.text('avatar_url').nullable()
      table.text('acces_token').notNullable()
      table.text('refresh_token').nullable()
      table.timestamp('expires_at', { useTz: true }).notNullable()
      table.timestamp('revoked_at', { useTz: true }).nullable()
      table.timestamp('created_at', { useTz: true }).notNullable()
      table.timestamp('updated_at', { useTz: true }).notNullable()

      table.unique(['provider_name', 'user_provider_id'])
      table.unique(['user_id', 'provider_name'])

      table.check('expires_at > created_at')
      table.check('revoked_at IS NULL OR revoked_at >= created_at')
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
