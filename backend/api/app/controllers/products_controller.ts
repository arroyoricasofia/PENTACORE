import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import ProductsService from '#services/products_service'
import {
  ProductCreateRequestSchema,
  ProductIndexParamsSchema,
  ProductUpdateBasicInfoRequestSchema,
  ProductUpdateReturnPolicyRequestSchema,
  ProductUpdateIncrementRequestSchema,
  ReturnPolicyCreateRequest,
} from '@pentacore/validators'
import { z } from 'zod'
import { parseError } from '#helpers/error_narrowing'
import UnifiedPolicy from '#policies/unified_policy'
import { PermissionAction, UserType } from '@pentacore/models'

@inject()
export default class ProductsController {
  constructor(protected products: ProductsService) {}

  async index({ logger, request, response, auth }: HttpContext) {
    logger.trace('Product index request created', { request })
    const validateParams = ProductIndexParamsSchema.safeParse(request.qs())

    if (!validateParams.success) {
      logger.warn('Invalid listing the products', validateParams.error)
      return response.badRequest(validateParams.error)
    }

    await auth.check()
    const user = auth.user
    const isStaff = !!(
      user &&
      (user.userType === UserType.EMPLOYEE ||
        user.userType === UserType.ROOT ||
        user.userType === UserType.SYSTEM_ADMIN ||
        user.userType === UserType.STAFF)
    )
    const products = await this.products.productsIndex(validateParams.data, user?.id, isStaff)
    logger.trace('Successfully retrieved products', products)
    return response.ok(products)
  }

  async store({ logger, request, response, bouncer }: HttpContext) {
    logger.trace('Product create request created', { request })
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.PRODUCT_CREATE)
    const validateParams = ProductCreateRequestSchema.safeParse(request.body())

    if (!validateParams.success) {
      logger.warn('Invalid creating the product', validateParams.error)
      return response.badRequest(validateParams.error)
    }

    try {
      const product = await this.products.createProduct(validateParams.data)
      return response.created(product)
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

  async show({ logger, params, request, response, auth }: HttpContext) {
    logger.trace('Product show request created', { request })
    const validateId = z.coerce.number().positive().min(1).safeParse(params.id)
    const validateIncludeParams = z
      .boolean()
      .safeParse(request.input('includeInactiveParams', false))

    if (!validateId.success) {
      logger.warn('Invalid showing the product', validateId.error)
      return response.badRequest(validateId.error)
    }

    if (!validateIncludeParams.success) {
      logger.warn('Invalid showing the product', validateIncludeParams.error)
      return response.badRequest(validateIncludeParams.error)
    }

    await auth.check()
    const product = await this.products.getProduct(validateId.data, false, auth.user?.id)
    return response.ok(product)
  }

  async showBySlug({ logger, params, request, response, auth }: HttpContext) {
    logger.trace('Product show request created', { request })
    const validateSlug = z.string().safeParse(params.slug)
    const validateIncludeParams = z
      .boolean()
      .safeParse(request.input('includeInactiveParams', false))

    if (!validateSlug.success) {
      logger.warn('Invalid showing the product', validateSlug.error)
      return response.badRequest(validateSlug.error)
    }

    if (!validateIncludeParams.success) {
      logger.warn('Invalid showing the product', validateIncludeParams.error)
      return response.badRequest(validateIncludeParams.error)
    }

    await auth.check()
    const product = await this.products.getProduct(validateSlug.data, false, auth.user?.id)
    return response.ok(product)
  }

  async update({ logger, params, request, response, bouncer }: HttpContext) {
    logger.trace('Product update request created', { request })
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.PRODUCT_UPDATE)
    const validateParams = z.coerce.number().int().min(1).safeParse(params.id)
    const validateBody = ProductUpdateBasicInfoRequestSchema.safeParse(request.body())

    if (!validateParams.success) {
      logger.warn('Invalid updating the product', validateParams.error)
      return response.badRequest(validateParams.error)
    }

    if (!validateBody.success) {
      logger.warn('Invalid updating the product', validateBody.error)
      return response.badRequest(validateBody.error)
    }

    const product = await this.products.updateBasicInfo(validateParams.data, validateBody.data)
    return response.ok(product)
  }

  async destroy({ logger, params, response, bouncer }: HttpContext) {
    logger.trace('Product delete request created', { params })
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.PRODUCT_DELETE)
    const validateParams = z.coerce.number().int().min(1).safeParse(params.id)

    if (!validateParams.success) {
      logger.warn('Invalid deleting the product', validateParams.error)
      return response.badRequest(validateParams.error)
    }

    await this.products.deleteProduct(validateParams.data)
    return response.noContent()
  }

  async restore({ logger, params, response, bouncer }: HttpContext) {
    logger.trace('Product restore request created', { params })
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.PRODUCT_UPDATE)
    const validateParams = z.coerce.number().int().min(1).safeParse(params.id)

    if (!validateParams.success) {
      logger.warn('Invalid restoring the product', validateParams.error)
      return response.badRequest(validateParams.error)
    }

    await this.products.restoreProduct(validateParams.data)
    return response.noContent()
  }

  async updateAssociatedVariation({ logger, params, response, bouncer }: HttpContext) {
    logger.trace('Product update associated variation request created', { params })
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.PRODUCT_UPDATE)
    const validateIdParams = z.coerce.number().int().min(1).safeParse(params.id)
    const validateVariationParams = z.coerce
      .number()
      .int()
      .min(1)
      .nullable()
      .safeParse(params.variation_id)

    if (!validateIdParams.success) {
      logger.warn(
        'Invalid updating the associated variation of the product',
        validateIdParams.error
      )
      return response.badRequest(validateIdParams.error)
    }

    if (!validateVariationParams.success) {
      logger.warn(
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

  async updateDefaultVariation({ logger, params, response, bouncer }: HttpContext) {
    logger.trace('Product update default variation request created', { params })
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.PRODUCT_UPDATE)
    const validateIdParams = z.coerce.number().int().min(1).safeParse(params.id)
    const validateVariationParams = z.coerce.number().int().min(1).safeParse(params.variation_id)

    if (!validateIdParams.success) {
      logger.warn('Invalid updating the default variation of the product', validateIdParams.error)
      return response.badRequest(validateIdParams.error)
    }

    if (!validateVariationParams.success) {
      logger.warn(
        'Invalid updating the default variation of the product',
        validateVariationParams.error
      )
      return response.badRequest(validateVariationParams.error)
    }

    await this.products.updateDefaultVariation(validateIdParams.data, validateVariationParams.data)
    return response.noContent()
  }

  async updateDescription({ logger, params, request, response, bouncer }: HttpContext) {
    logger.trace('Product update description request created', { params, request })
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.PRODUCT_UPDATE)
    const validateIdParams = z.coerce.number().int().min(1).safeParse(params.id)
    const validateDescriptionBody = z.string().safeParse(request.body().description)

    if (!validateIdParams.success) {
      logger.warn('Invalid updating the product description', validateIdParams.error)
      return response.badRequest(validateIdParams.error)
    }

    if (!validateDescriptionBody.success) {
      logger.warn('Invalid updating the product description', validateDescriptionBody.error)
      return response.badRequest(validateDescriptionBody.error)
    }

    await this.products.updateProductDescription(
      validateIdParams.data,
      validateDescriptionBody.data
    )
    return response.noContent()
  }

  async updateReturnPolicy({ logger, params, request, response, bouncer }: HttpContext) {
    logger.trace('Product update return policy request created', { params, request })
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.PRODUCT_UPDATE)
    const validateId = z.coerce.number().positive().min(1).safeParse(params.id)
    const validateRequest = ProductUpdateReturnPolicyRequestSchema.safeParse(request.body())

    if (!validateId.success) {
      logger.warn('Failed to validate update return policy', validateId.error)
      return response.badRequest(validateId.error)
    }

    if (!validateRequest.success) {
      logger.warn('Failed to validate update return policy', validateRequest.error.message)
      return response.badRequest(validateRequest.error.message)
    }

    let returnPolicyInput: number | ReturnPolicyCreateRequest | null
    if (validateRequest.data.returnPolicyId === null) {
      returnPolicyInput = null
    } else {
      returnPolicyInput = validateRequest.data.returnPolicyId ?? validateRequest.data.returnPolicy!
    }

    const product = await this.products.updateProductReturnPolicy(
      validateId.data,
      returnPolicyInput
    )

    return response.ok({ data: product })
  }

  async updateIncrement({ logger, params, request, response, bouncer }: HttpContext) {
    logger.trace('Product update increment request created', { params })
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.PRODUCT_UPDATE)
    const validateId = z.coerce.number().positive().min(1).safeParse(params.id)
    const validateRequest = ProductUpdateIncrementRequestSchema.safeParse(request.body())

    if (!validateId.success) {
      logger.warn('Failed to validate update increment', validateId.error)
      return response.badRequest(validateId.error)
    }

    if (!validateRequest.success) {
      logger.warn('Failed to validate update increment body', validateRequest.error.message)
      return response.badRequest(validateRequest.error.message)
    }

    const product = await this.products.updateProductIncrement(
      validateId.data,
      validateRequest.data
    )
    return response.ok(product)
  }
}
