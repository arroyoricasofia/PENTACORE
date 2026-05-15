import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import { NotificationsService } from '#services/notifications_service'
import { NotificationsIndexRequestSchema } from '@pentacore/validators'

@inject()
export default class NotificationsController {
  constructor(protected notifications: NotificationsService) {}

  async index({ logger, request, response, auth }: HttpContext) {
    const user = auth.user!
    logger.trace({ userId: user.id, qs: request.qs() }, 'Received request to list notifications')

    const validateRequest = NotificationsIndexRequestSchema.safeParse(request.qs())

    if (!validateRequest.success) {
      logger.warn(
        'Invalid parameters for NotificationsController index',
        validateRequest.error.message
      )
      return response.badRequest(validateRequest.error.message)
    }

    const result = await this.notifications.index(user.id, validateRequest.data)

    logger.trace(
      { userId: user.id, count: result.all().length },
      'Notifications listed successfully'
    )
    return response.ok({ data: result })
  }

  async unreadCount({ logger, response, auth }: HttpContext) {
    const user = auth.user!
    logger.trace({ userId: user.id }, 'Received request to get unread notifications count')

    const count = await this.notifications.getUnreadCount(user.id)

    logger.trace({ userId: user.id, count }, 'Unread count retrieved successfully')
    return response.ok({ data: { count } })
  }

  async markAsRead({ logger, params, response, auth }: HttpContext) {
    const user = auth.user!
    const notificationId = Number(params.id)
    logger.trace(
      { notificationId, userId: user.id },
      'Received request to mark notification as read'
    )

    if (!notificationId || Number.isNaN(notificationId)) {
      return response.badRequest({ message: 'Invalid notification ID' })
    }

    const notification = await this.notifications.markAsRead(notificationId, user.id)
    return response.ok({ data: notification })
  }

  async markAllAsRead({ logger, response, auth }: HttpContext) {
    const user = auth.user!
    logger.trace({ userId: user.id }, 'Received request to mark all notifications as read')
    const affected = await this.notifications.markAllAsRead(user.id)
    return response.ok({ data: { affected } })
  }

  async destroy({ logger, params, response, auth }: HttpContext) {
    const user = auth.user!
    const notificationId = Number(params.id)
    logger.trace(
      { notificationId, userId: user.id },
      'Received request to soft-delete notification'
    )

    if (!notificationId || Number.isNaN(notificationId)) {
      return response.badRequest({ message: 'Invalid notification ID' })
    }

    await this.notifications.destroy(notificationId, user.id)
    return response.noContent()
  }
}
