import { BaseSchema } from '@adonisjs/lucid/schema'
import { UserType } from '@pentacore/models'

export default class extends BaseSchema {
  protected tableName = 'users'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.uuid('id').primary()
      table.string('email').notNullable().unique()
      table.string('password').nullable()
      table.boolean('is_email_verified').notNullable().defaultTo(false)
      table.timestamp('email_verified_at', { useTz: true }).nullable()
      table.enum('user_type', Object.values(UserType)).notNullable()
      table.string('first_name').notNullable()
      table.string('last_name').notNullable()
      table.string('contact_no').nullable()
      table.string('avatar_url').nullable()
      table.boolean('is_active').notNullable().defaultTo(true)
      table.timestamp('last_login_at', { useTz: true }).nullable()
      table.string('email_verification_token').nullable()
      table.timestamp('email_verification_token_expires_at').nullable()
      table.string('password_reset_token').nullable()
      table.timestamp('password_reset_token_expires_at').nullable()
      table.string('two_factor_secret').nullable()
      table.text('two_factor_recovery_codes').nullable()
      table.timestamp('two_factor_confirmed_at').nullable()
      table.timestamp('created_at', { useTz: true }).notNullable()
      table.timestamp('updated_at', { useTz: true }).notNullable()
      table.timestamp('deleted_at')

      table.check(
        `(is_email_verified = false AND email_verified_at IS NULL) OR (is_email_verified = true AND email_verified_at IS NOT NULL)`
      )
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
