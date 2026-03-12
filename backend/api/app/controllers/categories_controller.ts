import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import CategoriesService from '#services/categories_service'
import {
  CategoryCreateRequestSchema,
  CategoryUpdateReturnPolicyRequestSchema,
} from '@pentacore/validators'
import { z } from 'zod'
import logger from '@adonisjs/core/services/logger'
import { ProductUnit } from '@pentacore/models'

@inject()
export default class CategoriesController {
  constructor(protected categories: CategoriesService) {}

  async index({ response }: HttpContext) {
    logger.info('Fetching all categories')
    const categories = await this.categories.fetchAllCategories()
    return response.ok(categories)
  }

  async store({ request, response }: HttpContext) {
    logger.info('Creating new category', request.body())
    const validateRequest = CategoryCreateRequestSchema.safeParse(request.body())

    if (!validateRequest.success) {
      logger.error('Failed to validate category creation request', validateRequest.error)
      logger.info(validateRequest.error)
      logger.info(request.body())
      return response.badRequest(validateRequest.error)
    }

    const category = await this.categories.createCategory(validateRequest.data)
    return response.created(category)
  }

  async show({ params, response }: HttpContext) {
    logger.info('Fetching category by ID', { id: params.id })
    const validateId = z.coerce.number().positive().min(1).safeParse(params.id)

    if (!validateId.success) {
      logger.error('Failed to validate category ID', validateId.error)
      return response.badRequest(validateId.error)
    }

    const category = await this.categories.fetchCategory(validateId.data)
    return response.ok(category)
  }

  async updateName({ params, request, response }: HttpContext) {
    logger.info('Fetching update name', request.body())
    const validateId = z.coerce.number().positive().min(1).safeParse(params.id)
    const validateRequest = z.string().min(1).safeParse(request.body().name)

    if (!validateId.success) {
      logger.error('Failed to validate update name', validateId.error)
      return response.badRequest(validateId.error)
    }

    if (!validateRequest.success) {
      logger.error('Failed to validate update name', validateId.error)
      return response.badRequest(validateRequest.error)
    }

    const category = await this.categories.updateCategoryName(validateId.data, validateRequest.data)
    return response.ok(category)
  }

  async updateUnit({ params, request, response }: HttpContext) {
    logger.info('Updating category unit', request.body())
    const validateId = z.coerce.number().positive().min(1).safeParse(params.id)
    const validateRequest = z
      .object({
        measurement: z.enum(ProductUnit),
      })
      .safeParse(request.body())

    if (!validateId.success) {
      logger.error('Failed to validate category update measurement: category ID', validateId.error)
      return response.badRequest(validateId.error)
    }

    if (!validateRequest.success) {
      logger.error('Failed to validate category update measurement: measurement', validateId.error)
      return response.badRequest(validateRequest.error)
    }

    const category = await this.categories.updateCategoryUnit(
      validateId.data,
      validateRequest.data.measurement
    )
    return response.ok(category)
  }

  async updateReturnPolicy({ params, request, response }: HttpContext) {
    logger.info('Fetching update return policy', request.body())
    const validateId = z.coerce.number().positive().min(1).safeParse(params.id)
    const validateRequest = CategoryUpdateReturnPolicyRequestSchema.safeParse(request.body())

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

    const category = await this.categories.updateCategoryReturnPolicy(
      validateId.data,
      returnPolicyInput
    )

    return response.ok(category)
  }

  async destroy({ params, response }: HttpContext) {
    logger.info('Fetching delete category', { id: params.id })
    const validateId = z.coerce.number().positive().min(1).safeParse(params.id)

    if (!validateId.success) {
      logger.error('Failed to validate delete category ID', validateId.error)
      return response.badRequest(validateId.error)
    }

    await this.categories.deleteCategory(validateId.data)
    return response.noContent()
  }

  async restore({ params, response }: HttpContext) {
    logger.info('Fetching restore category', { id: params.id })
    const validateId = z.coerce.number().positive().min(1).safeParse(params.id)

    if (!validateId.success) {
      logger.error('Failed to validate restore category ID', validateId.error)
      return response.badRequest(validateId.error)
    }

    await this.categories.restoreCategory(validateId.data)
    return response.noContent()
  }

  async showBySlug({ params, response }: HttpContext) {
    logger.info('Fetching category by ID', { id: params.id })
    const validateSlug = z.string().safeParse(params.slug)

    if (!validateSlug.success) {
      logger.error('Failed to validate category ID', validateSlug.error)
      return response.badRequest(validateSlug.error)
    }

    const category = await this.categories.fetchCategory(validateSlug.data)
    return response.ok(category)
  }
}
