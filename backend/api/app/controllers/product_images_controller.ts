import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import ProductImagesService from '#services/product_images_service'
import { z } from 'zod'
import { randomUUID } from 'node:crypto'
import drive from '@adonisjs/drive/services/main'
import UnifiedPolicy from '#policies/unified_policy'
import { PermissionAction } from '@pentacore/models'

@inject()
export default class ProductImagesController {
  constructor(protected products: ProductImagesService) {}
  async store({ logger, params, request, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.PRODUCT_UPDATE)
    logger.trace('Received request to upload product image', { productId: params.product_id })
    const validateParams = z.coerce.number().int().min(1).safeParse(params.product_id)

    if (!validateParams.success) {
      logger.warn('Invalid product ID', { errors: validateParams.error })
      return response.badRequest(validateParams.error)
    }

    const image = request.file('image', {
      size: '4mb',
      extnames: ['jpg', 'png', 'jpeg'],
    })

    if (!image || !image.isValid) {
      return response.badRequest({ errors: image ? image.errors : 'Image file is required' })
    }

    const fileName = `${randomUUID()}.${image.extname}`
    const diskPath = `products/${fileName}`
    await image.moveToDisk(diskPath)

    const imageUrl = await drive.use('fs').getUrl(diskPath)
    const productImage = await this.products.addImage(validateParams.data, imageUrl)
    return response.created({ data: productImage })
  }

  async destroy({ logger, params, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.PRODUCT_UPDATE)
    logger.trace('Received request to upload product image', { productId: params.product_id })
    const validateProductId = z.coerce.number().int().min(1).safeParse(params.product_id)
    const validateImageId = z.coerce.number().int().min(1).safeParse(params.id)

    if (!validateProductId.success) {
      logger.warn('Invalid product ID', { errors: validateProductId.error })
      return response.badRequest(validateProductId.error)
    }

    if (!validateImageId.success) {
      logger.warn('Invalid image ID', { errors: validateImageId.error })
      return response.badRequest(validateImageId.error)
    }

    await this.products.deleteImage(validateProductId.data, validateImageId.data)
    return response.noContent()
  }

  async setDefaultImage({ logger, params, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.PRODUCT_UPDATE)
    logger.trace('Received request to set default product image', {
      productId: params.product_id,
      imageId: params.id,
    })
    const validateProductId = z.coerce.number().int().min(1).safeParse(params.product_id)
    const validateImageId = z.coerce.number().int().min(1).safeParse(params.id)

    if (!validateProductId.success) {
      logger.warn('Invalid product ID', { errors: validateProductId.error })
      return response.badRequest(validateProductId.error)
    }

    if (!validateImageId.success) {
      logger.warn('Invalid image ID', { errors: validateImageId.error })
      return response.badRequest(validateImageId.error)
    }

    await this.products.setDefaultImage(validateProductId.data, validateImageId.data)
    return response.noContent()
  }
}
