import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import CategoriesService from '#services/categories_service'
import {
  CategoryCreateRequestSchema,
  CategoryUpdateItemClassRequestSchema,
} from '@pentacore/validators'
import { z } from 'zod'
import { ProductUnit, PermissionAction } from '@pentacore/models'
import { toError } from '#helpers/to_error'
import UnifiedPolicy from '#policies/unified_policy'

import { CategoriesIndexParamsRawSchema } from '@pentacore/validators'

@inject()
export default class CategoriesController {
  constructor(protected categories: CategoriesService) {}

  async index({ logger, request, response }: HttpContext) {
    logger.trace('Fetching all categories')
    const validateParams = CategoriesIndexParamsRawSchema.safeParse(request.qs())
    const params = validateParams.success ? validateParams.data : undefined
    const categories = await this.categories.fetchAllCategories(params)
    return response.ok(categories)
  }

  async store({ logger, request, response, bouncer }: HttpContext) {
    logger.trace('Creating new category', request.body())
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.CATEGORY_MANAGE)
    const validateRequest = CategoryCreateRequestSchema.safeParse(request.body())

    if (!validateRequest.success) {
      logger.warn('Failed to validate category creation request', validateRequest.error.message)
      logger.warn(validateRequest.error.message)
      logger.warn(request.body())
      return response.badRequest(validateRequest.error.message)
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
    logger.trace('Fetching category by ID', { id: params.id })
    const validateId = z.coerce.number().positive().min(1).safeParse(params.id)

    if (!validateId.success) {
      logger.warn('Failed to validate category ID', validateId.error.message)
      return response.badRequest(validateId.error.message)
    }

    const category = await this.categories.fetchCategory(validateId.data)
    return response.ok(category)
  }

  async variations({ logger, params, request, response }: HttpContext) {
    logger.trace('Fetching category variations', { id: params.id, query: request.qs() })
    const validateId = z.coerce.number().positive().min(1).safeParse(params.id)
    const validateQuery = z
      .object({
        sub_category: z.coerce.number().positive().min(1).optional(),
      })
      .safeParse(request.qs())

    if (!validateId.success) {
      logger.warn('Failed to validate category ID for variations', validateId.error.message)
      return response.badRequest(validateId.error.message)
    }

    if (!validateQuery.success) {
      logger.warn('Failed to validate category variations query', validateQuery.error.message)
      return response.badRequest(validateQuery.error.message)
    }

    const variations = await this.categories.fetchCategoryVariations(
      validateId.data,
      validateQuery.data.sub_category
    )
    return response.ok(variations)
  }

  async updateName({ logger, params, request, response, bouncer }: HttpContext) {
    logger.trace('Fetching update name', request.body())
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.CATEGORY_MANAGE)
    const validateId = z.coerce.number().positive().min(1).safeParse(params.id)
    const validateRequest = z.string().min(1).safeParse(request.body().name)

    if (!validateId.success) {
      logger.warn('Failed to validate update name', validateId.error.message)
      return response.badRequest(validateId.error.message)
    }

    if (!validateRequest.success) {
      logger.warn('Failed to validate update name', validateId.error)
      return response.badRequest(validateRequest.error.message)
    }

    const category = await this.categories.updateCategoryName(validateId.data, validateRequest.data)
    return response.ok(category)
  }

  async updateUnit({ logger, params, request, response, bouncer }: HttpContext) {
    logger.trace('Updating category unit', request.body())
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.CATEGORY_MANAGE)
    const validateId = z.coerce.number().positive().min(1).safeParse(params.id)
    const validateRequest = z
      .object({
        measurement: z.enum(ProductUnit),
      })
      .safeParse(request.body())

    if (!validateId.success) {
      logger.warn(
        'Failed to validate category update measurement: category ID',
        validateId.error.message
      )
      return response.badRequest(validateId.error.message)
    }

    if (!validateRequest.success) {
      logger.warn('Failed to validate category update measurement: measurement', validateId.error)
      return response.badRequest(validateRequest.error.message)
    }

    const category = await this.categories.updateCategoryUnit(
      validateId.data,
      validateRequest.data.measurement
    )
    return response.ok(category)
  }

  async updateItemClass({ logger, params, request, response, bouncer, auth }: HttpContext) {
    logger.trace('Updating category item class', request.body())
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.CATEGORY_MANAGE)
    const validateId = z.coerce.number().positive().min(1).safeParse(params.id)
    const validateRequest = CategoryUpdateItemClassRequestSchema.safeParse(request.body())

    if (!validateId.success) {
      logger.warn(
        'Failed to validate category update item class: category ID',
        validateId.error.message
      )
      return response.badRequest(validateId.error.message)
    }

    if (!validateRequest.success) {
      logger.warn('Failed to validate category update item class: itemClass', validateRequest.error)
      return response.badRequest(validateRequest.error.message)
    }

    const category = await this.categories.updateCategoryItemClass(
      validateId.data,
      validateRequest.data.itemClass,
      auth.user,
      { logger, params, request, response, bouncer, auth } as unknown as HttpContext
    )
    return response.ok(category)
  }

  async destroy({ logger, params, response, bouncer }: HttpContext) {
    logger.trace('Fetching delete category', { id: params.id })
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.CATEGORY_MANAGE)
    const validateId = z.coerce.number().positive().min(1).safeParse(params.id)

    if (!validateId.success) {
      logger.warn('Failed to validate delete category ID', validateId.error.message)
      return response.badRequest(validateId.error.message)
    }

    await this.categories.deleteCategory(validateId.data)
    return response.noContent()
  }

  async restore({ logger, params, response, bouncer }: HttpContext) {
    logger.trace('Fetching restore category', { id: params.id })
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.CATEGORY_MANAGE)
    const validateId = z.coerce.number().positive().min(1).safeParse(params.id)

    if (!validateId.success) {
      logger.warn('Failed to validate restore category ID', validateId.error.message)
      return response.badRequest(validateId.error.message)
    }

    await this.categories.restoreCategory(validateId.data)
    return response.noContent()
  }

  async showBySlug({ logger, params, response }: HttpContext) {
    logger.trace('Fetching category by ID', { id: params.id })
    const validateSlug = z.string().safeParse(params.slug)

    if (!validateSlug.success) {
      logger.warn('Failed to validate category ID', validateSlug.error.message)
      return response.badRequest(validateSlug.error.message)
    }

    const category = await this.categories.fetchCategory(validateSlug.data)
    return response.ok(category)
  }
}
