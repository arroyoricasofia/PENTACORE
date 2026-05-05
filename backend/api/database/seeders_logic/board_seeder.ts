import { BaseSeeder } from '@adonisjs/lucid/seeders'
import { ProductSeederHelper } from './utils/product_seeder_helper.js'
import boardsData from '../data/products/boards.json' with { type: 'json' }

export default class BoardSeeder extends BaseSeeder {
  async run() {
    await ProductSeederHelper.seed(boardsData)
  }
}
