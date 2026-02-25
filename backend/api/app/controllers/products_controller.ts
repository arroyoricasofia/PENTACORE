import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import ProductsService from '#services/products_service'
import { cuid } from '@adonisjs/core/helpers'
import logger from '@adonisjs/core/services/logger'
import {
  ProductCreateRequestSchema,
  ProductIndexParamsSchema,
  ProductUpdateBasicInfoRequestSchema,
} from '@pentacore/validators'
import { z } from 'zod'

@inject()
export default class ProductsController {
  constructor(protected products: ProductsService) {}

  async index({ request, response }: HttpContext) {
    logger.info('Product index request created', { request })
    const validateParams = ProductIndexParamsSchema.safeParse(request.qs())

    if (!validateParams.success) {
      logger.error('Invalid listing the products', validateParams.error)
      return response.badRequest(validateParams.error)
    }

    const products = await this.products.getProducts(validateParams.data)
    return response.ok({ data: products })
  }

  async store({ request, response }: HttpContext) {
    logger.info('Product create request created', { request })
    const validateParams = ProductCreateRequestSchema.safeParse(request.body())

    if (!validateParams.success) {
      logger.error('Invalid creating the product', validateParams.error)
      return response.badRequest(validateParams.error)
    }

    const images = request.files('images', {
      size: '4mb',
      extnames: ['jpg', 'png', 'jpeg'],
    })

    const invalidImages = images.filter((image) => {
      return !image.isValid
    })

    if (invalidImages.length) {
      return response.badRequest({
        errors: invalidImages.map((image) => ({
          name: image.clientName,
          errors: image.errors,
        })),
      })
    }

    const imagesList = await Promise.all(
      images.map(async (image, index) => {
        const fileName = `${cuid()}.${image.extname}`
        await image.moveToDisk(`uploads/products/${fileName}`)
        return {
          index,
          url: `uploads/products/${fileName}`,
        }
      })
    )

    const product = this.products.createProduct(validateParams.data, imagesList)
    return response.created({ data: product })
  }

  async show({ params, request, response }: HttpContext) {
    logger.info('Product show request created', { request })
    const validateParams = z.string().safeParse(params.id)
    const validateIncludeParams = z
      .boolean()
      .safeParse(request.input('includeInactiveParams', false))

    if (!validateParams.success) {
      logger.error('Invalid showing the product', validateParams.error)
      return response.badRequest(validateParams.error)
    }

    if (!validateIncludeParams.success) {
      logger.error('Invalid showing the product', validateIncludeParams.error)
      return response.badRequest(validateIncludeParams.error)
    }

    const product = await this.products.getProduct(validateParams.data)
    return response.ok({ data: product })
  }

  async update({ params, request, response }: HttpContext) {
    logger.info('Product update request created', { request })
    const validateParams = z.coerce.number().int().min(1).safeParse(params.id)
    const validateBody = ProductUpdateBasicInfoRequestSchema.safeParse(request.body())

    if (!validateParams.success) {
      logger.error('Invalid updating the product', validateParams.error)
      return response.badRequest(validateParams.error)
    }

    if (!validateBody.success) {
      logger.error('Invalid updating the product', validateBody.error)
      return response.badRequest(validateBody.error)
    }

    const product = await this.products.updateBasicInfo(validateParams.data, validateBody.data)
    return response.ok({ data: product })
  }

  async destroy({ params, response }: HttpContext) {
    logger.info('Product delete request created', { params })
    const validateParams = z.coerce.number().int().min(1).safeParse(params.id)

    if (!validateParams.success) {
      logger.error('Invalid deleting the product', validateParams.error)
      return response.badRequest(validateParams.error)
    }

    await this.products.deleteProduct(validateParams.data)
    return response.noContent()
  }

  async restore({ params, response }: HttpContext) {
    logger.info('Product restore request created', { params })
    const validateParams = z.coerce.number().int().min(1).safeParse(params.id)

    if (!validateParams.success) {
      logger.error('Invalid restoring the product', validateParams.error)
      return response.badRequest(validateParams.error)
    }

    await this.products.restoreProduct(validateParams.data)
    return response.noContent()
  }

  async updateAssociatedVariation({ params, response }: HttpContext) {
    logger.info('Product update associated variation request created', { params })
    const validateIdParams = z.coerce.number().int().min(1).safeParse(params.id)
    const validateVariationParams = z.coerce
      .number()
      .int()
      .min(1)
      .nullable()
      .safeParse(params.variation_id)

    if (!validateIdParams.success) {
      logger.error(
        'Invalid updating the associated variation of the product',
        validateIdParams.error
      )
      return response.badRequest(validateIdParams.error)
    }

    if (!validateVariationParams.success) {
      logger.error(
        'Invalid updating the associated variation of the product',
        validateVariationParams.error
      )
      return response.badRequest(validateVariationParams.error)
    }

    await this.products.updateAssociatedVariation(
      validateIdParams.data,
      validateVariationParams.data
    )
    return response.noContent()
  }
}
