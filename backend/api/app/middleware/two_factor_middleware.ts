import { type HttpContext } from '@adonisjs/core/http'
import { type NextFn } from '@adonisjs/core/types/http'

export default class TwoFactorMiddleware {
  async handle(ctx: HttpContext, next: NextFn) {
    const { session, response, auth } = ctx

    // If the user is already fully authenticated via AuthMiddleware, any two_factor_user_id
    // in the session is a stale artifact from an abandoned login attempt. Heal the session.
    if (auth.user) {
      if (session.get('two_factor_user_id')) {
        session.forget('two_factor_user_id')
      }
      return next()
    }

    if (session.get('two_factor_user_id')) {
      return response.unauthorized({ message: 'Two-factor authentication required.' })
    }

    return next()
  }
}
