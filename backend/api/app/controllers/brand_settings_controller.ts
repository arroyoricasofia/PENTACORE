import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import { FilesService } from '#services/files_service'
import BrandSetting from '#models/brand_setting'
import { FileResourceType, FileType, PermissionAction } from '@pentacore/models'
import UnifiedPolicy from '#policies/unified_policy'
import { BrandSettingUpdateSchema } from '@pentacore/validators'

@inject()
export default class BrandSettingsController {
  constructor(protected filesService: FilesService) {}

  /** Get all brand settings as a public key-value map */
  async index({ response }: HttpContext) {
    const settings = await BrandSetting.query().select('key', 'value')
    const configMap = settings.reduce(
      (acc, curr) => {
        acc[curr.key] = curr.value
        return acc
      },
      {} as Record<string, any>
    )

    return response.ok(configMap)
  }

  /** Update brand settings config (restricted to settings:update) */
  async update({ request, auth, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.BRAND_MANAGE)

    const validateRequest = BrandSettingUpdateSchema.safeParse(request.body())

    if (!validateRequest.success) {
      return response.badRequest({ errors: validateRequest.error.flatten() })
    }

    const user = auth.user!

    const setting = await BrandSetting.updateOrCreate(
      { key: validateRequest.data.key },
      { value: validateRequest.data.value, updatedBy: user.id }
    )

    return response.ok(setting)
  }

  /** Upload dedicated brand assets (restricted to settings:update) */
  async uploadAsset({ request, auth, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.SETTINGS_UPDATE)

    const fileUpload = request.file('file', {
      size: '10mb',
      extnames: ['jpg', 'png', 'jpeg', 'svg', 'webp', 'gif'],
    })

    if (!fileUpload || !fileUpload.isValid) {
      return response.badRequest({ errors: fileUpload ? fileUpload.errors : 'File is required' })
    }

    const file = await this.filesService.uploadMultipart(fileUpload, {
      resourceType: FileResourceType.BRAND_ASSET,
      resourceId: null,
      fileType: FileType.IMAGE,
      uploadedBy: auth.user?.id,
      folder: 'brand-assets',
    })

    return response.created({ data: file })
  }
}
