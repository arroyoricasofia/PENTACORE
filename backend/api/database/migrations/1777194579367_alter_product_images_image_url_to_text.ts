import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  async up() {
    // product_images table is replaced by files table, no action needed
  }

  async down() {
    // product_images table is replaced by files table, no action needed
  }
}
