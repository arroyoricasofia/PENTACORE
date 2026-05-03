import { type HttpContext } from '@adonisjs/core/http'
import env from '#start/env'
import { type NextFn } from '@adonisjs/core/types/http'

export default class XenditWebhookMiddleware {
  async handle({ request, response }: HttpContext, next: NextFn) {
    const token = request.header('x-callback-token')

    if (token !== env.get('XENDIT_WEBHOOK_TOKEN')) {
      return response.unauthorized({ message: 'Invalid webhook token' })
    }

    await next()
  }
}
