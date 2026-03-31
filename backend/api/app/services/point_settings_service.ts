import logger from '@adonisjs/core/services/logger'
import PointSetting from '#models/point_setting'
import type {
  CreatePointSettingRequest,
  UpdatePointSettingRequest,
  PageRequest,
} from '@pentacore/validators'
import { PromotionStatus } from '@pentacore/models'

export class PointSettingsService {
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

  async createPointSetting(request: CreatePointSettingRequest) {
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
    return setting
  }

  async updatePointSetting(id: number, request: UpdatePointSettingRequest) {
    logger.info('Updating point setting', { id })
    const setting = await PointSetting.findOrFail(id)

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
    return setting
  }

  async deletePointSetting(id: number) {
    logger.info('Deleting point setting', { id })
    const setting = await PointSetting.findOrFail(id)
    await setting.delete()
    logger.info('Point setting deleted successfully', { id })
  }

  async toggleStatus(id: number) {
    const setting = await PointSetting.findOrFail(id)
    setting.status =
      setting.status === PromotionStatus.ACTIVE ? PromotionStatus.INACTIVE : PromotionStatus.ACTIVE
    await setting.save()
    logger.info('Point setting status toggled', { id, newStatus: setting.status })
    return setting
  }
}
