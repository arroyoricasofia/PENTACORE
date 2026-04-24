import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import CategoriesService from '#services/categories_service'
import { CategoryCreateRequestSchema } from '@pentacore/validators'
import { z } from 'zod'
import { ProductUnit } from '@pentacore/models'
import { toError } from '#helpers/to_error'

@inject()
export default class CategoriesController {
  constructor(protected categories: CategoriesService) {}

  async index({ logger, response }: HttpContext) {
    logger.trace('Fetching all categories')
    const categories = await this.categories.fetchAllCategories()
    return response.ok(categories)
  }

  async store({ logger, request, response }: HttpContext) {
    logger.info('Creating new category', request.body())
    const validateRequest = CategoryCreateRequestSchema.safeParse(request.body())

    if (!validateRequest.success) {
      logger.error('Failed to validate category creation request', validateRequest.error)
      logger.info(validateRequest.error)
      logger.info(request.body())
      return response.badRequest(validateRequest.error)
    }

    try {
      const category = await this.categories.createCategory(validateRequest.data)
      return response.created(category)
    } catch (error: unknown) {
      const parsedError = toError(error) as Error & { code?: string; constraint?: string }

      if (parsedError.code === '23505') {
        const duplicateField = parsedError.constraint?.includes('sub_categories_slug_unique')
          ? 'sub category'
          : 'category'

        return response.conflict({
          message: `A ${duplicateField} with the same slug already exists.`,
          error: parsedError.message,
        })
      }

      throw error
    }
  }

  async show({ logger, params, response }: HttpContext) {
    logger.info('Fetching category by ID', { id: params.id })
    const validateId = z.coerce.number().positive().min(1).safeParse(params.id)

    if (!validateId.success) {
      logger.error('Failed to validate category ID', validateId.error)
      return response.badRequest(validateId.error)
    }

    const category = await this.categories.fetchCategory(validateId.data)
    return response.ok(category)
  }

  async updateName({ logger, params, request, response }: HttpContext) {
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

  async updateUnit({ logger, params, request, response }: HttpContext) {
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

  async destroy({ logger, params, response }: HttpContext) {
    logger.info('Fetching delete category', { id: params.id })
    const validateId = z.coerce.number().positive().min(1).safeParse(params.id)

    if (!validateId.success) {
      logger.error('Failed to validate delete category ID', validateId.error)
      return response.badRequest(validateId.error)
    }

    await this.categories.deleteCategory(validateId.data)
    return response.noContent()
  }

  async restore({ logger, params, response }: HttpContext) {
    logger.info('Fetching restore category', { id: params.id })
    const validateId = z.coerce.number().positive().min(1).safeParse(params.id)

    if (!validateId.success) {
      logger.error('Failed to validate restore category ID', validateId.error)
      return response.badRequest(validateId.error)
    }

    await this.categories.restoreCategory(validateId.data)
    return response.noContent()
  }

  async showBySlug({ logger, params, response }: HttpContext) {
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
