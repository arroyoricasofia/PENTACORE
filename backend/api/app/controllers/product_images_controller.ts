import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import ProductImagesService from '#services/product_images_service'
import { FilesService } from '#services/files_service'
import { z } from 'zod'
import UnifiedPolicy from '#policies/unified_policy'
import { PermissionAction, FileResourceType, FileType } from '@pentacore/models'
import File from '#models/file'

@inject()
export default class ProductImagesController {
  constructor(
    protected products: ProductImagesService,
    protected filesService: FilesService
  ) {}

  async store({ logger, params, request, response, bouncer, auth }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.PRODUCT_UPDATE)
    logger.trace('Received request to upload product image', { productId: params.product_id })
    const validateParams = z.coerce.number().int().min(1).safeParse(params.product_id)

    if (!validateParams.success) {
      logger.warn('Invalid product ID', { errors: validateParams.error })
      return response.badRequest(validateParams.error)
    }

    const image = request.file('image', {
      size: '4mb',
      extnames: ['jpg', 'png', 'jpeg', 'webp'],
    })

    if (!image || !image.isValid) {
      return response.badRequest({ errors: image ? image.errors : 'Image file is required' })
    }

    const maxOrderFile = await File.query()
      .where('resourceType', FileResourceType.PRODUCT)
      .where('resourceId', String(validateParams.data))
      .orderBy('sortOrder', 'desc')
      .first()
    const newOrder =
      maxOrderFile && maxOrderFile.sortOrder !== null ? maxOrderFile.sortOrder + 1 : 0

    const file = await this.filesService.uploadMultipart(image, {
      resourceType: FileResourceType.PRODUCT,
      resourceId: String(validateParams.data),
      fileType: FileType.IMAGE,
      uploadedBy: auth.user?.id,
      folder: 'products',
      sortOrder: newOrder,
    })

    return response.created({ data: file })
  }

  async destroy({ logger, params, response, bouncer, auth }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.PRODUCT_UPDATE)
    logger.trace('Received request to delete product image', {
      productId: params.product_id,
      id: params.id,
    })
    const validateProductId = z.coerce.number().int().min(1).safeParse(params.product_id)
    const validateImageId = z.string().uuid().safeParse(params.id)

    if (!validateProductId.success) {
      logger.warn('Invalid product ID', { errors: validateProductId.error })
      return response.badRequest(validateProductId.error)
    }

    if (!validateImageId.success) {
      logger.warn('Invalid image ID (must be UUID)', { errors: validateImageId.error })
      return response.badRequest(validateImageId.error)
    }

    await this.products.deleteImage(validateProductId.data, validateImageId.data, auth.user)
    return response.noContent()
  }

  async setDefaultImage({ logger, params, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.PRODUCT_UPDATE)
    logger.trace('Received request to set default product image', {
      productId: params.product_id,
      imageId: params.id,
    })
    const validateProductId = z.coerce.number().int().min(1).safeParse(params.product_id)
    const validateImageId = z.string().uuid().safeParse(params.id)

    if (!validateProductId.success) {
      logger.warn('Invalid product ID', { errors: validateProductId.error })
      return response.badRequest(validateProductId.error)
    }

    if (!validateImageId.success) {
      logger.warn('Invalid image ID (must be UUID)', { errors: validateImageId.error })
      return response.badRequest(validateImageId.error)
    }

    await this.products.setDefaultImage(validateProductId.data, validateImageId.data)
    return response.noContent()
  }
}
