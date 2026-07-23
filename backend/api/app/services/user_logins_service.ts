import { inject } from '@adonisjs/core'
import UserLogin from '#models/user_login'
import type { HttpContext } from '@adonisjs/core/http'
import logger from '@adonisjs/core/services/logger'

export interface RecordLoginAttemptOptions {
  userId?: string | null
  status: 'success' | 'failed' | 'blocked' | 'mfa_challenged'
  failureReason?: string | null
  ctx: HttpContext
  deviceFingerprint?: string | null
}

@inject()
export class UserLoginsService {
  /**
   * Record a user login attempt asynchronously and non-blockingly.
   */
  async record(options: RecordLoginAttemptOptions) {
    try {
      const { userId, status, failureReason, ctx, deviceFingerprint } = options
      const ipAddress = ctx.request.ip()
      const userAgent = ctx.request.header('user-agent') ?? null
      const sessionId = ctx.session?.sessionId ?? null
      const fingerprint =
        deviceFingerprint ??
        (ctx.request.header('x-device-fingerprint') as string | undefined) ??
        null

      let isNewIp = false
      let isNewDevice = false

      if (userId && status === 'success') {
        const existingIp = await UserLogin.query()
          .where('userId', userId)
          .where('ipAddress', ipAddress)
          .where('status', 'success')
          .first()
        isNewIp = !existingIp

        if (userAgent) {
          const existingDevice = await UserLogin.query()
            .where('userId', userId)
            .where('userAgent', userAgent)
            .where('status', 'success')
            .first()
          isNewDevice = !existingDevice
        }
      }

      await UserLogin.create({
        userId: userId ?? null,
        status,
        failureReason: failureReason ?? null,
        ipAddress,
        userAgent,
        deviceFingerprint: fingerprint,
        isNewIp,
        isNewDevice,
        sessionId,
      })

      logger.info('User login event recorded', {
        userId,
        status,
        failureReason,
        ipAddress,
        isNewIp,
        isNewDevice,
      })
    } catch (error) {
      logger.error({ error }, 'Failed to record user login event')
    }
  }
}
