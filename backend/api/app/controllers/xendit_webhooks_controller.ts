import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import logger from '@adonisjs/core/services/logger'
import env from '#start/env'
import { XenditWebhooksService } from '#services/xendit_webhooks_service'

@inject()
export default class XenditWebhooksController {
  constructor(protected xenditWebhooks: XenditWebhooksService) {}

  async receive({ request, response }: HttpContext) {
    logger.info('Xendit webhook hit', {
      headers: request.headers(),
      body: request.body(),
    })
    const callbackToken = request.header('x-callback-token')
    const xenditToken = env.get('XENDIT_WEBHOOK_TOKEN')

    if (xenditToken && callbackToken !== xenditToken) {
      logger.warn('Xendit webhook unauthorized token')
      return response.unauthorized('Invalid callback token')
    }

    await this.xenditWebhooks.handleWebhook(request.body())

    return response.ok('Received')
  }
}
