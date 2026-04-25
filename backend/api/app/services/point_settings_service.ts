import logger from '@adonisjs/core/services/logger'
import PointSetting from '#models/point_setting'
import type {
  CreatePointSettingRequest,
  UpdatePointSettingRequest,
  PageRequest,
} from '@pentacore/validators'
import { PromotionStatus } from '@pentacore/models'
import AuditService from '#services/audit_service'
import type User from '#models/user'
import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'

@inject()
export class PointSettingsService {
  constructor(protected audit: AuditService) {}
  async getPointSettings(request: PageRequest) {
    logger.info('Fetching point settings', { request })

    const query = PointSetting.query().orderBy('createdAt', 'desc')

    if (request.query) {
      query.whereILike('category', `%${request.query}%`)
    }

    const settings = await query.paginate(request.page, request.pageSize)
    logger.info('Point settings fetched successfully', { count: settings.total })
    return settings
  }

  async getPointSetting(id: number) {
    logger.info('Retrieving point setting', { id })
    return await PointSetting.findOrFail(id)
  }

  async createPointSetting(request: CreatePointSettingRequest, actor?: User, ctx?: HttpContext) {
    logger.info('Creating point setting', { category: request.category })

    const setting = await PointSetting.create({
      category: request.category,
      baseRulePoints: request.baseRulePoints,
      baseRuleAmount: request.baseRuleAmount.toString(),
      incrementalRulePoints: request.incrementalRulePoints,
      incrementalRuleAmount: request.incrementalRuleAmount.toString(),
      status: request.status,
    })

    logger.info('Point setting created successfully', { id: setting.id })

    if (actor) {
      await this.audit.log(actor, {
        event: 'marketing.point_setting_created',
        auditableType: 'PointSetting',
        auditableId: setting.id.toString(),
        newValues: setting.toJSON(),
        ctx,
      })
    }

    return setting
  }

  async updatePointSetting(
    id: number,
    request: UpdatePointSettingRequest,
    actor?: User,
    ctx?: HttpContext
  ) {
    logger.info('Updating point setting', { id })
    const setting = await PointSetting.findOrFail(id)
    const oldValues = setting.toJSON()

    const data: any = {}
    if (request.category) data.category = request.category
    if (request.baseRulePoints !== undefined) data.baseRulePoints = request.baseRulePoints
    if (request.baseRuleAmount !== undefined)
      data.baseRuleAmount = request.baseRuleAmount.toString()
    if (request.incrementalRulePoints !== undefined)
      data.incrementalRulePoints = request.incrementalRulePoints
    if (request.incrementalRuleAmount !== undefined)
      data.incrementalRuleAmount = request.incrementalRuleAmount.toString()
    if (request.status) data.status = request.status

    setting.merge(data)
    await setting.save()

    logger.info('Point setting updated successfully', { id: setting.id })

    if (actor) {
      await this.audit.log(actor, {
        event: 'marketing.point_setting_updated',
        auditableType: 'PointSetting',
        auditableId: setting.id.toString(),
        oldValues,
        newValues: setting.toJSON(),
        ctx,
      })
    }

    return setting
  }

  async deletePointSetting(id: number, actor?: User, ctx?: HttpContext) {
    logger.info('Deleting point setting', { id })
    const setting = await PointSetting.findOrFail(id)
    const oldValues = setting.toJSON()
    await setting.delete()
    logger.info('Point setting deleted successfully', { id })

    if (actor) {
      await this.audit.log(actor, {
        event: 'marketing.point_setting_deleted',
        auditableType: 'PointSetting',
        auditableId: setting.id.toString(),
        oldValues,
        ctx,
      })
    }
  }

  async toggleStatus(id: number, actor?: User, ctx?: HttpContext) {
    const setting = await PointSetting.findOrFail(id)
    const oldValues = setting.toJSON()
    setting.status =
      setting.status === PromotionStatus.ACTIVE ? PromotionStatus.INACTIVE : PromotionStatus.ACTIVE
    await setting.save()
    logger.info('Point setting status toggled', { id, newStatus: setting.status })

    if (actor) {
      await this.audit.log(actor, {
        event: 'marketing.point_setting_status_toggled',
        auditableType: 'PointSetting',
        auditableId: setting.id.toString(),
        oldValues,
        newValues: setting.toJSON(),
        ctx,
      })
    }

    return setting
  }
}
