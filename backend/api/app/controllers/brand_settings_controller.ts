import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import { FilesService } from '#services/files_service'
import { BrandFaviconService } from '#services/brand_favicon_service'
import BrandSetting from '#models/brand_setting'
import { FileResourceType, FileType, PermissionAction } from '@pentacore/models'
import UnifiedPolicy from '#policies/unified_policy'
import { BrandSettingUpdateSchema, FaviconUploadTargetSchema } from '@pentacore/validators'

@inject()
export default class BrandSettingsController {
  constructor(
    protected filesService: FilesService,
    protected faviconService: BrandFaviconService
  ) {}

  /** Get all brand settings as a public key-value map */
  async index({ response }: HttpContext) {
    response.header('Cache-Control', 'no-store')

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
    const { key, value } = validateRequest.data

    const setting = await BrandSetting.updateOrCreate({ key }, { value, updatedBy: user.id })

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

  /** Upload single master image to automatically generate multi-size platform favicons */
  async uploadFavicon({ request, auth, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.BRAND_MANAGE)

    const targetParam = request.input('target', 'store')
    const targetValidation = FaviconUploadTargetSchema.safeParse(targetParam)

    if (!targetValidation.success) {
      return response.badRequest({ errors: 'Target must be either "store" or "portal"' })
    }

    const fileUpload = request.file('file', {
      size: '10mb',
      extnames: ['jpg', 'png', 'jpeg', 'svg', 'webp', 'gif'],
    })

    if (!fileUpload || !fileUpload.isValid) {
      return response.badRequest({ errors: fileUpload ? fileUpload.errors : 'File is required' })
    }

    const faviconSet = await this.faviconService.generateAndSaveFavicons(
      fileUpload,
      targetValidation.data,
      auth.user
    )

    return response.ok({
      message: 'Favicon suite generated and updated successfully',
      target: targetValidation.data,
      data: faviconSet,
    })
  }
}
