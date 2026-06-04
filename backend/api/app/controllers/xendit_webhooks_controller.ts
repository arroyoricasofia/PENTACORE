import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import env from '#start/env'
import { XenditWebhooksService } from '#services/xendit_webhooks_service'
import logger from '@adonisjs/core/services/logger'
const paymentLogger = logger.use('payments')

@inject()
export default class XenditWebhooksController {
  constructor(protected xenditWebhooks: XenditWebhooksService) {}

  async receive({ request, response }: HttpContext) {
    paymentLogger.info(
      {
        headers: request.headers(),
        body: request.body(),
      },
      'Xendit webhook hit'
    )
    const callbackToken = request.header('x-callback-token')
    const xenditToken = env.get('XENDIT_WEBHOOK_TOKEN')

    if (xenditToken && callbackToken !== xenditToken) {
      paymentLogger.warn('Xendit webhook unauthorized token')
      return response.unauthorized('Invalid callback token')
    }

    await this.xenditWebhooks.handleWebhook(request.body())

    return response.ok('Received')
  }

  async receivePaymentMethod({ request, response }: HttpContext) {
    paymentLogger.info(
      {
        headers: request.headers(),
        body: request.body(),
      },
      'Xendit payment method webhook hit'
    )
    const callbackToken = request.header('x-callback-token')
    const xenditToken = env.get('XENDIT_WEBHOOK_TOKEN')

    if (xenditToken && callbackToken !== xenditToken) {
      paymentLogger.warn('Xendit payment method webhook unauthorized token')
      return response.unauthorized('Invalid callback token')
    }

    await this.xenditWebhooks.handlePaymentMethodWebhook(request.body())

    return response.ok('Received')
  }
}
