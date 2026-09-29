import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  async up() {
    // Reset critical_level and low_stock_level to 0 for all warehouse stocks
    // associated with slow moving ("For Order") products.
    await this.db.rawQuery(`
      UPDATE warehouse_stocks ws
      SET critical_level = 0, low_stock_level = 0
      FROM variations v
      JOIN products p ON p.id = v.product_id
      WHERE ws.variation_id = v.id
        AND p.type = 'slow moving'
    `)
  }

  async down() {
    // No-op rollback
  }
}
