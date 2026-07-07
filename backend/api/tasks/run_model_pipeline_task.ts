import { CronJob } from 'cron'
import logger from '@adonisjs/core/services/logger'
import env from '#start/env'

export default class RunModelPipelineTask {
  private job: CronJob

  constructor() {
    this.job = new CronJob(
      '0 2 * * 1', // 2:00 AM every Monday (Asia/Manila timezone)
      async () => {
        await this.run()
      },
      null,
      true,
      'Asia/Manila'
    )
    logger.info('Weekly model pipeline task initialized to run on Mondays at 2:00 AM')
  }

  async run() {
    logger.info('Starting scheduled weekly model training pipeline execution')
    try {
      const modelApiUrl = env.get('MODEL_API_URL', 'http://localhost:8000')
      const response = await fetch(`${modelApiUrl}/pipeline/run`, {
        method: 'POST',
      })

      if (!response.ok) {
        throw new Error(`Model API trigger failed with status: ${response.status}`)
      }

      logger.info('Weekly model training pipeline triggered successfully')
    } catch (error) {
      logger.error({ err: error }, 'Failed to trigger weekly model training pipeline')
    }
  }

  stop() {
    this.job.stop()
  }
}
