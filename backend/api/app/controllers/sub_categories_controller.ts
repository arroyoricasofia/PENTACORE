import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import { z } from 'zod'
import SubCategoriesService from '#services/sub_categories_service'
import { toError } from '#helpers/to_error'
import UnifiedPolicy from '#policies/unified_policy'
import { PermissionAction } from '@pentacore/models'

@inject()
export default class SubCategoriesController {
  constructor(protected subCategories: SubCategoriesService) {}

  async index({ logger, params, response }: HttpContext) {
    logger.trace('Grabbing sub categories for category ID: %d', params.category_id)
    const validateCategoryId = z.coerce.number().int().positive().safeParse(params.category_id)

    if (!validateCategoryId.success) {
      logger.warn('Invalid category ID: %o', params.category_id)
      return response.badRequest({ error: 'Invalid category ID' })
    }

    const subCategories = await this.subCategories.getCategorySubCategories(validateCategoryId.data)
    return response.ok({ data: subCategories })
  }

  async store({ logger, params, request, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.CATEGORY_MANAGE)
    logger.trace('Creating sub category for category ID: %d', params.category_id, request.body())
    const validateCategoryId = z.coerce.number().int().positive().safeParse(params.category_id)
    const validateRequest = z
      .object({
        name: z.string().min(1).max(255),
      })
      .safeParse(request.body())

    if (!validateCategoryId.success) {
      logger.warn('Invalid category ID: %o', params.category_id)
      return response.badRequest({ error: 'Invalid category ID' })
    }

    if (!validateRequest.success) {
      logger.warn('Invalid request body: %o', request.body())
      return response.badRequest(validateRequest.error.message)
    }

    try {
      const subCategory = await this.subCategories.createSubCategory(
        validateRequest.data.name,
        validateCategoryId.data
      )

      return response.created({ data: subCategory })
    } catch (error: unknown) {
      const parsedError = toError(error) as Error & { code?: string }
      if (parsedError.code === '23505') {
        return response.conflict({
          message: 'A sub category with the same slug already exists.',
          error: parsedError.message,
        })
      }

      throw error
    }
  }

  async update({ logger, params, request, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.CATEGORY_MANAGE)
    logger.trace('Updating sub category ID: %d with data: %o', params.id, request.body())
    const validateSubCategoryId = z.coerce.number().int().positive().safeParse(params.id)
    const validateRequest = z
      .object({
        name: z.string().min(1).max(255),
      })
      .safeParse(request.body())

    if (!validateSubCategoryId.success) {
      logger.warn('Invalid sub category ID: %o', params.id)
      return response.badRequest({ error: 'Invalid sub category ID' })
    }

    if (!validateRequest.success) {
      logger.warn('Invalid request body: %o', request.body())
      return response.badRequest(validateRequest.error.message)
    }

    try {
      const result = await this.subCategories.updateSubCategoryName(
        validateSubCategoryId.data,
        validateRequest.data.name
      )

      return response.ok(result.serialize())
    } catch (error: unknown) {
      const parsedError = toError(error) as Error & { code?: string }
      if (parsedError.code === '23505') {
        return response.conflict({
          message: 'A sub category with the same slug already exists.',
          error: parsedError.message,
        })
      }

      throw error
    }
  }

  async destroy({ logger, params, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.CATEGORY_MANAGE)
    logger.trace('Deleting sub category ID: %d', params.id)
    const validateSubCategoryId = z.coerce.number().int().positive().safeParse(params.id)

    if (!validateSubCategoryId.success) {
      logger.warn('Invalid sub category ID: %o', params.id)
      return response.badRequest({ error: 'Invalid sub category ID' })
    }

    const result = await this.subCategories.deleteSubCategory(validateSubCategoryId.data)

    if (result instanceof Error) {
      return response.notFound({ error: result.message })
    }

    return response.noContent()
  }
}
