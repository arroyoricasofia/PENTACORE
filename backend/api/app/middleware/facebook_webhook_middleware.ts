import { createHmac } from 'node:crypto'
import env from '#start/env'
import { type HttpContext } from '@adonisjs/core/http'
import { type NextFn } from '@adonisjs/core/types/http'

export default class FacebookWebhookMiddleware {
  async handle({ request, response }: HttpContext, next: NextFn) {
    const signature = request.header('x-hub-signature-256')

    const rawBody = request.raw()

    const expected =
      'sha256=' +
      createHmac('sha256', env.get('FACEBOOK_APP_SECRET'))
        .update(rawBody ?? '')
        .digest('hex')

    if (!signature || signature !== expected) {
      return response.unauthorized({ message: 'Invalid signature' })
    }

    await next()
  }
}
