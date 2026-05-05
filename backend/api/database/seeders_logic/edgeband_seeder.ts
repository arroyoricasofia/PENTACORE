import { BaseSeeder } from '@adonisjs/lucid/seeders'
import { ProductSeederHelper } from './utils/product_seeder_helper.js'
import edgebandsData from '../data/products/edgebands.json' with { type: 'json' }

export default class EdgebandSeeder extends BaseSeeder {
  async run() {
    await ProductSeederHelper.seed(edgebandsData)
  }
}
