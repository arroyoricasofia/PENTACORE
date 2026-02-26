import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import ProductImagesService from '#services/product_images_service'
import { z } from 'zod'
import logger from '@adonisjs/core/services/logger'
import { randomUUID } from 'node:crypto'

@inject()
export default class ProductImagesController {
  constructor(protected products: ProductImagesService) {}
  async store({ params, request, response }: HttpContext) {
    logger.info('Received request to upload product image', { productId: params.product_id })
    const validateParams = z.coerce.number().int().min(1).safeParse(params.product_id)

    if (!validateParams.success) {
      logger.error('Invalid product ID', { errors: validateParams.error })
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
    await image.moveToDisk(`uploads/products/${fileName}`)

    const imageUrl = `uploads/products/${fileName}`
    const productImage = await this.products.addImage(validateParams.data, imageUrl)
    return response.created({ data: productImage })
  }

  async destroy({ params, response }: HttpContext) {
    logger.info('Received request to upload product image', { productId: params.product_id })
    const validateProductId = z.coerce.number().int().min(1).safeParse(params.product_id)
    const validateImageId = z.coerce.number().int().min(1).safeParse(params.id)

    if (!validateProductId.success) {
      logger.error('Invalid product ID', { errors: validateProductId.error })
      return response.badRequest(validateProductId.error)
    }

    if (!validateImageId.success) {
      logger.error('Invalid image ID', { errors: validateImageId.error })
      return response.badRequest(validateImageId.error)
    }

    await this.products.deleteImage(validateProductId.data, validateImageId.data)
    return response.noContent()
  }

  async setDefaultImage({ params, response }: HttpContext) {
    logger.info('Received request to set default product image', {
      productId: params.product_id,
      imageId: params.id,
    })
    const validateProductId = z.coerce.number().int().min(1).safeParse(params.product_id)
    const validateImageId = z.coerce.number().int().min(1).safeParse(params.id)

    if (!validateProductId.success) {
      logger.error('Invalid product ID', { errors: validateProductId.error })
      return response.badRequest(validateProductId.error)
    }

    if (!validateImageId.success) {
      logger.error('Invalid image ID', { errors: validateImageId.error })
      return response.badRequest(validateImageId.error)
    }

    await this.products.setDefaultImage(validateProductId.data, validateImageId.data)
    return response.noContent()
  }

  async upload({ request, response }: HttpContext) {
    const image = request.file('image', {
      size: '4mb',
      extnames: ['jpg', 'png', 'jpeg'],
    })

    if (!image || !image.isValid) {
      return response.badRequest({ errors: image ? image.errors : 'Image file is required' })
    }

    const fileName = `${randomUUID()}.${image.extname}`
    await image.moveToDisk(`uploads/products/${fileName}`)

    const imageUrl = `uploads/products/${fileName}`
    return response.created({ data: { url: imageUrl } })
  }
}
