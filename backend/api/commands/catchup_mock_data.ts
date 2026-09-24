import { BaseCommand, flags } from '@adonisjs/core/ace'
import type { CommandOptions } from '@adonisjs/core/types/ace'
import DevCatchupSeederService from '#services/dev_catchup_seeder_service'
import db from '@adonisjs/lucid/services/db'
import SalesDataSeeder from '../database/seeders_logic/sales_data_seeder.ts'

export default class CatchupMockData extends BaseCommand {
  static commandName = 'db:catchup'
  static description =
    'Automatically append simulated orders and closing snapshots up to the current date'

  static options: CommandOptions = {
    startApp: true,
  }

  @flags.boolean({
    description:
      'Wipe and reseed all historical mock sales and inventory data from 2024 to present',
  })
  declare reseed: boolean

  async run() {
    if (this.reseed) {
      this.logger.info('Wiping transactional mock data for full reseed...')
      await db.rawQuery(`
        TRUNCATE TABLE 
          payment_approval_histories,
          payment_approvals,
          warehouse_release_queues,
          release_allocations,
          release_items,
          release_forms,
          order_status_histories,
          customer_order_items,
          customer_orders,
          purchase_orders,
          purchase_requisition_items,
          purchase_requisitions,
          inventory_order_staff,
          inventory_order_items,
          inventory_orders,
          warehouse_stock_batches,
          stock_movements,
          inventory_snapshot_items,
          inventory_snapshots,
          customer_product_discounts
        CASCADE;
      `)
      this.logger.info('Running SalesDataSeeder from 2024-01-01 to present...')
      const seeder = new SalesDataSeeder(db.connection())
      await seeder.run()
      this.logger.success('Reseed completed successfully.')
      return
    }

    this.logger.info('Starting dev catch-up simulation...')
    await DevCatchupSeederService.catchUpIfNeeded()
    this.logger.success('Catch-up process finished.')
  }
}
