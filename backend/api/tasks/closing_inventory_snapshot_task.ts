import { CronJob } from 'cron'
import logger from '@adonisjs/core/services/logger'
import InventorySnapshotService from '#services/inventory_snapshot_service'
import { inject } from '@adonisjs/core'
import { InventoryReportTime } from '@pentacore/models'

@inject()
export default class ClosingInventorySnapshotTask {
  private snapshotService: InventorySnapshotService
  private job: CronJob

  constructor() {
    this.snapshotService = new InventorySnapshotService()
    this.job = new CronJob(
      '00 17 * * *',
      async () => {
        await this.run()
      },
      null,
      true,
      'Asia/Manila'
    )
    logger.info('Closing inventory snapshot task initialized to run at 5:00 PM daily')
  }

  async run() {
    logger.info('Starting closing inventory snapshot task', { time: InventoryReportTime.OPENING })

    try {
      const result = await this.snapshotService.createDailySnapshots(InventoryReportTime.CLOSING)
      logger.info(`Closing inventory snapshot task completed`, result)
    } catch (error) {
      logger.error('Closing inventory snapshot task failed', error)
    }
  }

  stop() {
    this.job.stop()
  }
}
