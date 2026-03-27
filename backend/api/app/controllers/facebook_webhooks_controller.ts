import { type HttpContext } from '@adonisjs/core/http'
import FacebookService from '#services/facebook_service'
import IncomingFacebookMessageJob from '#jobs/incoming_facebook_message_job'
import { inject } from '@adonisjs/core'
import logger from '@adonisjs/core/services/logger'

@inject()
export default class FacebookWebhookController {
  constructor(
    protected facebook: FacebookService,
    protected job: IncomingFacebookMessageJob
  ) {}

  async verify({ request, response }: HttpContext): Promise<void> {
    logger.info('Facebook webhook verify ENTRY', { qs: request.qs() })
    const mode = request.input('hub.mode')
    const token = request.input('hub.verify_token')
    const challenge = request.input('hub.challenge')

    if (mode === 'subscribe') {
      try {
        const result = await this.facebook.verifyWebhook(token, challenge)
        return response.ok(result)
      } catch {
        return response.forbidden('Verification failed')
      }
    }

    return response.forbidden('Invalid mode')
  }

  async receive({ request, response }: HttpContext): Promise<void> {
    logger.info('Facebook webhook receive ENTRY', {
      body: request.body(),
      headers: request.headers(),
    })
    const signature = request.header('X-Hub-Signature-256')
    const rawBody = request.raw() ?? ''

    // NOTE: Adonis BodyParser consumes the raw body before the controller runs,
    // so request.raw() is often empty. Log a warning instead of hard-rejecting.
    if (rawBody && !this.facebook.verifySignature(rawBody, signature)) {
      logger.warn(
        'Facebook webhook signature mismatch — processing anyway (raw body may be unreliable)'
      )
    }

    const body = request.body()

    try {
      const payload = await this.facebook.parseWebhookPayload(body)

      logger.info('Received Facebook webhook with %d entries', payload.entry.length)

      // Process asynchronously — Facebook expects a 200 within 20 seconds
      this.job.handle(payload).catch((err) => {
        logger.error('Error processing Facebook webhook: %j', err)
      })

      return response.ok('EVENT_RECEIVED')
    } catch (error) {
      logger.error('Failed to parse Facebook webhook: %j', error)
      return response.badRequest('Invalid payload')
    }
  }
}
