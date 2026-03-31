import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import { PointSettingsService } from '#services/point_settings_service'
import {
  CreatePointSettingRequestSchema,
  UpdatePointSettingRequestSchema,
  PageRequestSchema,
} from '@pentacore/validators'
import { z } from 'zod'

@inject()
export default class PointSettingsController {
  constructor(protected pointSettings: PointSettingsService) {}

  async index({ request, response }: HttpContext) {
    const validateRequest = PageRequestSchema.safeParse(request.qs())
    if (!validateRequest.success) return response.badRequest(validateRequest.error.message)

    const settings = await this.pointSettings.getPointSettings(validateRequest.data)
    return response.ok(settings)
  }

  async show({ params, response }: HttpContext) {
    const validateId = z.coerce.number().positive().safeParse(params.id)
    if (!validateId.success) return response.badRequest(validateId.error.message)

    const setting = await this.pointSettings.getPointSetting(validateId.data)
    return response.ok(setting)
  }

  async store({ request, response }: HttpContext) {
    const validateRequest = CreatePointSettingRequestSchema.safeParse(request.body())
    if (!validateRequest.success) return response.badRequest(validateRequest.error.message)

    const setting = await this.pointSettings.createPointSetting(validateRequest.data)
    return response.created(setting)
  }

  async update({ params, request, response }: HttpContext) {
    const validateId = z.coerce.number().positive().safeParse(params.id)
    if (!validateId.success) return response.badRequest(validateId.error.message)

    const validateRequest = UpdatePointSettingRequestSchema.safeParse(request.body())
    if (!validateRequest.success) return response.badRequest(validateRequest.error.message)

    const setting = await this.pointSettings.updatePointSetting(
      validateId.data,
      validateRequest.data
    )
    return response.ok(setting)
  }

  async destroy({ params, response }: HttpContext) {
    const validateId = z.coerce.number().positive().safeParse(params.id)
    if (!validateId.success) return response.badRequest(validateId.error.message)

    await this.pointSettings.deletePointSetting(validateId.data)
    return response.noContent()
  }

  async toggleStatus({ params, response }: HttpContext) {
    const validateId = z.coerce.number().positive().safeParse(params.id)
    if (!validateId.success) return response.badRequest(validateId.error.message)

    const setting = await this.pointSettings.toggleStatus(validateId.data)
    return response.ok(setting)
  }
}
