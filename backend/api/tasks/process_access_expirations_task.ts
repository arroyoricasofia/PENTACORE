import { CronJob } from 'cron'
import { DateTime } from 'luxon'
import logger from '@adonisjs/core/services/logger'
import db from '@adonisjs/lucid/services/db'
import UserRole from '#models/user_role'
import { NotificationsService } from '#services/notifications_service'
import AuditService from '#services/audit_service'
import { AuthService } from '#services/auth_service'

const taskLogger = () => logger.use('app')

export default class ProcessAccessExpirationsTask {
  private job: CronJob
  private notifications = new NotificationsService()
  private audit = new AuditService()

  constructor() {
    this.job = new CronJob('* * * * *', () => this.run(), null, true, 'UTC')
    taskLogger().info('ProcessAccessExpirationsTask initialized (runs every minute)')
  }

  async run() {
    const now = DateTime.utc()
    const warningBoundary = now.plus({ minutes: 30 })

    try {
      const roleWarnings = await UserRole.query()
        .whereNotNull('expiresAt')
        .whereNull('revokedAt')
        .whereNull('expiringNotificationSentAt')
        .where('expiresAt', '>', now.toSQL()!)
        .where('expiresAt', '<=', warningBoundary.toSQL()!)
        .preload('role')

      for (const assignment of roleWarnings) {
        if (
          assignment.expiresAt &&
          assignment.expiresAt.diff(assignment.startsAt, 'minutes').minutes >= 60
        ) {
          await this.notifications.create({
            userId: assignment.userId,
            title: 'Temporary role expiring soon',
            content: `${assignment.role.roleName} access expires at ${assignment.expiresAt.toUTC().toISO()}.`,
            actionUrl: `/accounts/edit/${assignment.userId}`,
            notificationType: 'TEMPORARY_ROLE_EXPIRING',
          })
        }
        assignment.expiringNotificationSentAt = now
        await assignment.save()
      }

      const expiredRoles = await UserRole.query()
        .whereNotNull('expiresAt')
        .whereNull('revokedAt')
        .whereNull('expiredNotificationSentAt')
        .where('expiresAt', '<=', now.toSQL()!)
        .preload('role')

      for (const assignment of expiredRoles) {
        await this.notifications.create({
          userId: assignment.userId,
          title: 'Temporary role expired',
          content: `${assignment.role.roleName} access expired. Your permanent role remains active.`,
          actionUrl: `/accounts/edit/${assignment.userId}`,
          notificationType: 'TEMPORARY_ROLE_EXPIRED',
        })
        await this.audit.log(null, {
          event: 'temporary_role.expired',
          auditableType: 'UserRole',
          auditableId: assignment.id,
          newValues: assignment.toJSON(),
        })
        assignment.expiredNotificationSentAt = now
        await assignment.save()
        await AuthService.clearAccessContext(assignment.userId)
      }

      const warehouseWarnings = await db
        .from('warehouse_scopes as scope')
        .join('warehouses as warehouse', 'warehouse.id', 'scope.warehouse_id')
        .whereNull('scope.revoked_at')
        .whereNull('scope.expiring_notification_sent_at')
        .whereNotNull('scope.expires_at')
        .where('scope.expires_at', '>', now.toSQL()!)
        .where('scope.expires_at', '<=', warningBoundary.toSQL()!)
        .select('scope.user_id', 'scope.warehouse_id', 'scope.expires_at', 'warehouse.name')

      for (const scope of warehouseWarnings) {
        await this.notifications.create({
          userId: scope.user_id,
          title: 'Warehouse access expiring soon',
          content: `${scope.name} access expires at ${DateTime.fromJSDate(new Date(scope.expires_at)).toUTC().toISO()}.`,
          actionUrl: `/warehouses/${scope.warehouse_id}`,
          notificationType: 'WAREHOUSE_ACCESS_EXPIRING',
        })
        await db
          .from('warehouse_scopes')
          .where('user_id', scope.user_id)
          .where('warehouse_id', scope.warehouse_id)
          .update({ expiring_notification_sent_at: now.toJSDate() })
      }

      const expiredScopes = await db
        .from('warehouse_scopes as scope')
        .join('warehouses as warehouse', 'warehouse.id', 'scope.warehouse_id')
        .whereNull('scope.revoked_at')
        .whereNull('scope.expired_notification_sent_at')
        .whereNotNull('scope.expires_at')
        .where('scope.expires_at', '<=', now.toSQL()!)
        .select('scope.user_id', 'scope.warehouse_id', 'scope.expires_at', 'warehouse.name')

      for (const scope of expiredScopes) {
        await this.notifications.create({
          userId: scope.user_id,
          title: 'Warehouse access expired',
          content: `${scope.name} access has expired.`,
          actionUrl: `/warehouses/${scope.warehouse_id}`,
          notificationType: 'WAREHOUSE_ACCESS_EXPIRED',
        })
        await this.audit.log(null, {
          event: 'warehouse_access.expired',
          auditableType: 'WarehouseScope',
          auditableId: `${scope.user_id}:${scope.warehouse_id}`,
          newValues: scope,
        })
        await db
          .from('warehouse_scopes')
          .where('user_id', scope.user_id)
          .where('warehouse_id', scope.warehouse_id)
          .update({ expired_notification_sent_at: now.toJSDate() })
        await AuthService.clearAccessContext(scope.user_id)
      }
    } catch (error) {
      taskLogger().error({ error }, 'Failed to process access expirations')
    }
  }

  stop() {
    this.job.stop()
  }
}
