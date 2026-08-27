import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  async up() {
    // The original migration used table.index('status', 'order_id') which creates
    // a single-column index on 'status' named 'order_id' — not a composite index.
    // We need a composite index on (order_id, created_at) for the
    // ORDER BY created_at DESC LIMIT 1 correlated subquery pattern to be efficient.
    this.defer(async () => {
      // Drop the misnamed single-column index if it exists
      await this.db.rawQuery(`
        DROP INDEX IF EXISTS order_id
      `)

      // Create the correct composite index for latest-status lookups
      await this.db.rawQuery(`
        CREATE INDEX IF NOT EXISTS idx_order_status_histories_order_id_created_at
        ON order_status_histories (order_id, created_at DESC)
      `)
    })
  }

  async down() {
    this.defer(async () => {
      await this.db.rawQuery(`
        DROP INDEX IF EXISTS idx_order_status_histories_order_id_created_at
      `)

      // Recreate the original (incorrect) index to restore prior state
      await this.db.rawQuery(`
        CREATE INDEX order_id ON order_status_histories (status)
      `)
    })
  }
}
