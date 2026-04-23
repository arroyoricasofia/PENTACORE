import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import ProductsService from '#services/products_service'
import {
  ProductCreateRequestSchema,
  ProductIndexParamsSchema,
  ProductUpdateBasicInfoRequestSchema,
  ProductUpdateReturnPolicyRequestSchema,
} from '@pentacore/validators'
import { z } from 'zod'
import { parseError } from '#helpers/error_narrowing'

@inject()
export default class ProductsController {
  constructor(protected products: ProductsService) {}

  async index({ logger, request, response }: HttpContext) {
    logger.info('Product index request created', { request })
    const validateParams = ProductIndexParamsSchema.safeParse(request.qs())

    if (!validateParams.success) {
      logger.error('Invalid listing the products', validateParams.error)
      return response.badRequest(validateParams.error)
    }

    const products = await this.products.productsIndex(validateParams.data)
    return response.ok({ data: products })
  }

  async store({ logger, request, response }: HttpContext) {
    logger.info('Product create request created', { request })
    const validateParams = ProductCreateRequestSchema.safeParse(request.body())

    if (!validateParams.success) {
      logger.error('Invalid creating the product', validateParams.error)
      return response.badRequest(validateParams.error)
    }

    try {
      const product = await this.products.createProduct(validateParams.data)
      return response.created({ data: product })
    } catch (error) {
      const parsedError = parseError(error)

      logger.error('Error creating product', error)
      // Postgres unique violation error code
      if (parsedError.code === '23505') {
        return response
          .status(409)
          .send({ message: 'A product or variation with this exact name or SKU already exists.' })
      }
      if (parsedError.status !== undefined) {
        return response.status(parsedError.status).send({ message: parsedError.message })
      }
      return response.status(500).send({
        message: parsedError.message || 'An unexpected error occurred during product creation.',
      })
    }
  }

  async show({ logger, params, request, response }: HttpContext) {
    logger.info('Product show request created', { request })
    const validateId = z.coerce.number().positive().min(1).safeParse(params.id)
    const validateIncludeParams = z
      .boolean()
      .safeParse(request.input('includeInactiveParams', false))

    if (!validateId.success) {
      logger.error('Invalid showing the product', validateId.error)
      return response.badRequest(validateId.error)
    }

    if (!validateIncludeParams.success) {
      logger.error('Invalid showing the product', validateIncludeParams.error)
      return response.badRequest(validateIncludeParams.error)
    }

    const product = await this.products.getProduct(validateId.data)
    return response.ok({ data: product })
  }

  async showBySlug({ logger, params, request, response }: HttpContext) {
    logger.info('Product show request created', { request })
    const validateSlug = z.string().safeParse(params.slug)
    const validateIncludeParams = z
      .boolean()
      .safeParse(request.input('includeInactiveParams', false))

    if (!validateSlug.success) {
      logger.error('Invalid showing the product', validateSlug.error)
      return response.badRequest(validateSlug.error)
    }

    if (!validateIncludeParams.success) {
      logger.error('Invalid showing the product', validateIncludeParams.error)
      return response.badRequest(validateIncludeParams.error)
    }

    const product = await this.products.getProduct(validateSlug.data)
    return response.ok({ data: product })
  }

  async update({ logger, params, request, response }: HttpContext) {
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

  async destroy({ logger, params, response }: HttpContext) {
    logger.info('Product delete request created', { params })
    const validateParams = z.coerce.number().int().min(1).safeParse(params.id)

    if (!validateParams.success) {
      logger.error('Invalid deleting the product', validateParams.error)
      return response.badRequest(validateParams.error)
    }

    await this.products.deleteProduct(validateParams.data)
    return response.noContent()
  }

  async restore({ logger, params, response }: HttpContext) {
    logger.info('Product restore request created', { params })
    const validateParams = z.coerce.number().int().min(1).safeParse(params.id)

    if (!validateParams.success) {
      logger.error('Invalid restoring the product', validateParams.error)
      return response.badRequest(validateParams.error)
    }

    await this.products.restoreProduct(validateParams.data)
    return response.noContent()
  }

  async updateAssociatedVariation({ logger, params, response }: HttpContext) {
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

  async updateDefaultVariation({ logger, params, response }: HttpContext) {
    logger.info('Product update default variation request created', { params })
    const validateIdParams = z.coerce.number().int().min(1).safeParse(params.id)
    const validateVariationParams = z.coerce.number().int().min(1).safeParse(params.variation_id)

    if (!validateIdParams.success) {
      logger.error('Invalid updating the default variation of the product', validateIdParams.error)
      return response.badRequest(validateIdParams.error)
    }

    if (!validateVariationParams.success) {
      logger.error(
        'Invalid updating the default variation of the product',
        validateVariationParams.error
      )
      return response.badRequest(validateVariationParams.error)
    }

    await this.products.updateDefaultVariation(validateIdParams.data, validateVariationParams.data)
    return response.noContent()
  }

  async updateDescription({ logger, params, request, response }: HttpContext) {
    logger.info('Product update description request created', { params, request })
    const validateIdParams = z.coerce.number().int().min(1).safeParse(params.id)
    const validateDescriptionBody = z.string().safeParse(request.body().description)

    if (!validateIdParams.success) {
      logger.error('Invalid updating the product description', validateIdParams.error)
      return response.badRequest(validateIdParams.error)
    }

    if (!validateDescriptionBody.success) {
      logger.error('Invalid updating the product description', validateDescriptionBody.error)
      return response.badRequest(validateDescriptionBody.error)
    }

    await this.products.updateProductDescription(
      validateIdParams.data,
      validateDescriptionBody.data
    )
    return response.noContent()
  }

  async updateReturnPolicy({ logger, params, request, response }: HttpContext) {
    logger.info('Product update return policy request created', { params, request })
    const validateId = z.coerce.number().positive().min(1).safeParse(params.id)
    const validateRequest = ProductUpdateReturnPolicyRequestSchema.safeParse(request.body())

    if (!validateId.success) {
      logger.error('Failed to validate update return policy', validateId.error)
      return response.badRequest(validateId.error)
    }

    if (!validateRequest.success) {
      logger.error('Failed to validate update return policy', validateRequest.error)
      return response.badRequest(validateRequest.error)
    }

    const returnPolicyInput =
      validateRequest.data.returnPolicyId ?? validateRequest.data.returnPolicy!

    const product = await this.products.updateProductReturnPolicy(
      validateId.data,
      returnPolicyInput
    )

    return response.ok({ data: product })
  }
}
