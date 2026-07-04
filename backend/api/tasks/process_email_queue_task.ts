import { CronJob } from 'cron'
import logger from '@adonisjs/core/services/logger'
import { EmailQueueService } from '#services/email_queue_service'

const taskLogger = logger.use('app')

/**
 * Runs every minute and flushes the email_jobs queue.
 * Uses FOR UPDATE SKIP LOCKED for safe concurrent execution and
 * recovers any ghost jobs stuck in 'processing' from prior server crashes.
 */
export default class ProcessEmailQueueTask {
  private job: CronJob
  private emailQueue = new EmailQueueService()

  constructor() {
    this.job = new CronJob(
      '* * * * *',
      async () => {
        await this.run()
      },
      null,
      true,
      'Asia/Manila'
    )
    taskLogger.info('ProcessEmailQueueTask initialized (runs every minute)')
  }

  async run() {
    taskLogger.info('ProcessEmailQueueTask: flushing email queue')
    try {
      await this.emailQueue.processQueue()
    } catch (err) {
      taskLogger.error({ err }, 'ProcessEmailQueueTask: unhandled error during queue processing')
    }
  }

  stop() {
    this.job.stop()
  }
}
