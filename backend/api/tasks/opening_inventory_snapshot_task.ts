import { CronJob } from 'cron'
import logger from '@adonisjs/core/services/logger'
import InventorySnapshotService from '#services/inventory_snapshot_service'
import { inject } from '@adonisjs/core'
import { InventoryReportTime } from '@pentacore/models'

@inject()
export default class OpeningInventorySnapshotTask {
  private snapshotService: InventorySnapshotService
  private job: CronJob

  constructor() {
    this.snapshotService = new InventorySnapshotService()
    this.job = new CronJob(
      '00 7 * * *',
      async () => {
        await this.run()
      },
      null,
      true,
      'Asia/Manila'
    )
    logger.info('Opening inventory snapshot task initialized to run at 7:00 AM daily')
  }

  async run() {
    logger.info('Starting opening inventory snapshot task', { time: InventoryReportTime.OPENING })

    try {
      const result = await this.snapshotService.createDailySnapshots(InventoryReportTime.OPENING)
      logger.info(`Opening inventory snapshot task completed`, result)
    } catch (error) {
      logger.error('Opening inventory snapshot task failed', error)
    }
  }

  stop() {
    this.job.stop()
  }
}
