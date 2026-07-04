import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'email_jobs'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.uuid('id').primary()
      table.string('idempotency_key').notNullable().unique()
      table.string('type').notNullable()
      table.string('recipient').notNullable()
      table.jsonb('payload').notNullable()
      table.smallint('priority').notNullable().defaultTo(5)
      table.string('status').notNullable().defaultTo('pending')
      table.integer('attempts').notNullable().defaultTo(0)
      table.integer('max_attempts').notNullable().defaultTo(5)
      table.timestamp('next_attempt_at', { useTz: true }).notNullable().defaultTo(this.now())
      table.timestamp('processing_started_at', { useTz: true }).nullable()
      table.text('last_error').nullable()
      table.timestamp('sent_at', { useTz: true }).nullable()
      table.timestamp('created_at', { useTz: true }).notNullable().defaultTo(this.now())
    })

    this.schema.raw(`
      CREATE INDEX idx_email_jobs_due
      ON email_jobs (priority ASC, next_attempt_at ASC)
      WHERE status = 'pending'
    `)
  }

  async down() {
    this.schema.raw('DROP INDEX IF EXISTS idx_email_jobs_due')
    this.schema.dropTable(this.tableName)
  }
}
