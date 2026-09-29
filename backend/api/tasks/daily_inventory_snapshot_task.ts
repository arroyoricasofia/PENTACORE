import { CronJob } from 'cron'
import logger from '@adonisjs/core/services/logger'
import InventorySnapshotService from '#services/inventory_snapshot_service'
import { inject } from '@adonisjs/core'

@inject()
export default class DailyInventorySnapshotTask {
  private snapshotService: InventorySnapshotService
  private job: CronJob

  constructor() {
    this.snapshotService = new InventorySnapshotService()
    this.job = new CronJob(
      '0 0 * * *',
      async () => {
        await this.run()
      },
      null,
      true,
      'Asia/Manila'
    )
    logger.info('Daily inventory snapshot task initialized to run at 12:00 AM Manila time daily')
  }

  async run() {
    logger.info('Starting daily midnight inventory snapshot task')

    try {
      const result = await this.snapshotService.createMidnightSnapshots()
      logger.info('Daily midnight inventory snapshot task completed', result)
    } catch (error) {
      logger.error('Daily midnight inventory snapshot task failed', error)
    }
  }

  stop() {
    this.job.stop()
  }
}
