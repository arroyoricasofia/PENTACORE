import logger from '@adonisjs/core/services/logger'
import transmit from '@adonisjs/transmit/services/main'
import Notification from '#models/notification'
import type { CreateNotificationRequest, NotificationsIndexRequest } from '@pentacore/validators'
import { PortalBadgesService } from '#services/portal_badges_service'

export class NotificationsService {
  async index(userId: string, params: NotificationsIndexRequest) {
    logger.info({ userId, params }, 'NotificationsService index called')

    const query = Notification.query()
      .withScopes((scopes) => scopes.ignoreDeleted)
      .where('userId', userId)

    if (params.unread) {
      query.where('isRead', false)
    }

    query.orderBy('created_at', 'desc')

    const result = await query.paginate(params.page, params.pageSize)
    logger.info(
      { userId, count: result.all().length, total: result.getMeta().total },
      'Fetched notifications page'
    )
    return result
  }

  async getUnreadCount(userId: string): Promise<number> {
    logger.info({ userId }, 'NotificationsService getUnreadCount called')

    const result = await Notification.query()
      .withScopes((scopes) => scopes.ignoreDeleted)
      .where('userId', userId)
      .where('isRead', false)
      .count('* as total')
      .first()

    const total = Number(result?.$extras.total ?? 0)
    logger.info({ userId, total }, 'Calculated unread count')
    return total
  }

  async create(payload: CreateNotificationRequest): Promise<Notification> {
    logger.info(
      { userId: payload.userId, title: payload.title, type: payload.notificationType },
      'NotificationsService create called'
    )

    const notification = await Notification.create({
      userId: payload.userId,
      title: payload.title,
      content: payload.content,
      actionUrl: payload.actionUrl ?? null,
      notificationType: payload.notificationType ?? null,
      isRead: false,
    })

    // Broadcast via SSE for real-time delivery
    transmit.broadcast(`notifications/${payload.userId}`, {
      type: 'new_notification',
      notification: notification.serialize(),
    })

    void PortalBadgesService.invalidate()

    logger.info(
      { notificationId: notification.id },
      'NotificationsService notification created and broadcast'
    )

    return notification
  }

  async markAsRead(notificationId: number, userId: string): Promise<Notification> {
    logger.info({ notificationId, userId }, 'NotificationsService markAsRead called')

    const notification = await Notification.query()
      .withScopes((scopes) => scopes.ignoreDeleted)
      .where('id', notificationId)
      .where('userId', userId)
      .firstOrFail()

    notification.isRead = true
    await notification.save()

    logger.info({ notificationId }, 'Notification marked as read')
    return notification
  }

  async markAllAsRead(userId: string): Promise<number> {
    logger.info({ userId }, 'NotificationsService markAllAsRead called')

    const affected = await Notification.query()
      .withScopes((scopes) => scopes.ignoreDeleted)
      .where('userId', userId)
      .where('isRead', false)
      .update({ isRead: true })

    logger.info({ userId, affected }, 'All notifications marked as read')
    return Array.isArray(affected) ? affected[0] : affected
  }

  async destroy(notificationId: number, userId: string): Promise<void> {
    logger.info({ notificationId, userId }, 'NotificationsService destroy called')

    const notification = await Notification.query()
      .withScopes((scopes) => scopes.ignoreDeleted)
      .where('id', notificationId)
      .where('userId', userId)
      .firstOrFail()

    await notification.softDelete()
    logger.info({ notificationId }, 'Notification soft-deleted')
  }
}
