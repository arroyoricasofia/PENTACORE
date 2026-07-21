import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import { FilesService } from '#services/files_service'
import BrandSetting from '#models/brand_setting'
import { FileResourceType, FileType, PermissionAction } from '@pentacore/models'
import UnifiedPolicy from '#policies/unified_policy'
import { BrandSettingUpdateSchema } from '@pentacore/validators'

let cachedConfigMap: Record<string, any> | null = null

@inject()
export default class BrandSettingsController {
  constructor(protected filesService: FilesService) {}

  /** Get all brand settings as a public key-value map */
  async index({ response }: HttpContext) {
    response.header('Cache-Control', 'no-store')

    if (cachedConfigMap) {
      return response.ok(cachedConfigMap)
    }

    const settings = await BrandSetting.all()
    const configMap = settings.reduce(
      (acc, curr) => {
        let val = curr.value
        if (typeof val === 'string') {
          try {
            val = JSON.parse(val)
          } catch {}
        }
        acc[curr.key] = val
        return acc
      },
      {} as Record<string, any>
    )

    cachedConfigMap = configMap
    return response.ok(configMap)
  }

  /** Invalidate / refresh in-memory cache */
  public static clearCache() {
    cachedConfigMap = null
  }

  /** Update brand settings config (restricted to settings:update) */
  async update({ request, auth, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.BRAND_MANAGE)

    const validateRequest = BrandSettingUpdateSchema.safeParse(request.body())

    if (!validateRequest.success) {
      return response.badRequest({ errors: validateRequest.error.flatten() })
    }

    const user = auth.user!
    const { key, value } = validateRequest.data

    const setting = await BrandSetting.updateOrCreate(
      { key },
      { value, updatedBy: user.id }
    )

    // Associate file records in files table
    const fileIds: string[] = []
    if (value && typeof value === 'object') {
      if (value.fileId) {
        fileIds.push(value.fileId)
      } else if (Array.isArray(value)) {
        value.forEach((item: any) => {
          if (item?.fileId) fileIds.push(item.fileId)
        })
      }
    }

    if (fileIds.length > 0) {
      await this.filesService.associateFiles(fileIds, setting.id, user.id)
    }

    let val = setting.value
    if (typeof val === 'string') {
      try {
        val = JSON.parse(val)
      } catch {}
    }

    // Invalidate in-memory cache on update
    cachedConfigMap = null

    return response.ok({
      id: setting.id,
      key: setting.key,
      value: val,
      updatedBy: setting.updatedBy,
    })
  }

  /** Upload dedicated brand assets (restricted to settings:update) */
  async uploadAsset({ request, auth, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.BRAND_MANAGE)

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
