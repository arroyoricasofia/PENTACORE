import { CronJob } from 'cron'
import { DateTime } from 'luxon'
import app from '@adonisjs/core/services/app'
import logger from '@adonisjs/core/services/logger'
import RefundRequest from '#models/refund_request'
import { RefundRequestStatus } from '@pentacore/models'

// Lazily resolve logger to prevent boot-time crashes when files are eager loaded
const paymentsLogger = () => logger.use('payments')

export default class ExpireStaleReturnsTask {
  private job: CronJob

  constructor() {
    this.job = new CronJob(
      '10 * * * *',
      async () => {
        await this.run()
      },
      null,
      true,
      'Asia/Manila'
    )
    paymentsLogger().info('ExpireStaleReturnsTask initialized (runs hourly)')
  }

  async run() {
    const log = paymentsLogger()
    log.info('ExpireStaleReturnsTask: scanning for stale returns awaiting item drop-off')

    try {
      const cutoff = DateTime.now().minus({ days: 7 }).toJSDate()

      // Find refund requests in awaiting_return status that were last updated > 7 days ago
      const staleRequests = await RefundRequest.query()
        .where('status', RefundRequestStatus.AWAITING_RETURN)
        .where('updated_at', '<', cutoff)

      log.info(
        { staleCount: staleRequests.length },
        'ExpireStaleReturnsTask: found stale return requests to expire'
      )

      if (staleRequests.length === 0) {
        return
      }

      // Dynamically import the service to avoid eager loading dependencies at app boot time
      const { RefundRequestsService } = await import('#services/refund_requests_service')
      const refundRequestsService = await app.container.make(RefundRequestsService)

      // Revert stale Xendit payouts that have timed out
      try {
        log.info('ExpireStaleReturnsTask: scanning for stale Xendit payouts')
        await refundRequestsService.revertStaleXenditRefunds()
      } catch (err) {
        log.error({ err }, 'ExpireStaleReturnsTask: failed to revert stale Xendit payouts')
      }

      for (const request of staleRequests) {
        try {
          log.info({ id: request.id }, 'ExpireStaleReturnsTask: expiring return request')
          // Call destroy passing expire = true to trigger expiration flow
          await refundRequestsService.destroy(Number(request.id), undefined, undefined, true)
          log.info(
            { id: request.id },
            'ExpireStaleReturnsTask: successfully expired return request'
          )
        } catch (err) {
          log.error(
            { id: request.id, err },
            'ExpireStaleReturnsTask: failed to expire return request'
          )
        }
      }
    } catch (err) {
      log.error({ err }, 'ExpireStaleReturnsTask: failed to execute scanning/expiration run')
    }

    log.info('ExpireStaleReturnsTask: run complete')
  }

  stop() {
    this.job.stop()
  }
}
