import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import { z } from 'zod'
import SubCategoriesService from '#services/sub_categories_service'
import logger from '@adonisjs/core/services/logger'

@inject()
export default class SubCategoriesController {
  constructor(protected subCategories: SubCategoriesService) {}

  async index({ params, response }: HttpContext) {
    logger.info('Grabbing sub categories for category ID: %d', params.category_id)
    const validateCategoryId = z.coerce.number().int().positive().safeParse(params.category_id)

    if (!validateCategoryId.success) {
      logger.error('Invalid category ID: %o', params.category_id)
      return response.badRequest({ error: 'Invalid category ID' })
    }

    const subCategories = await this.subCategories.getCategorySubCategories(validateCategoryId.data)
    return response.ok({ data: subCategories })
  }

  async store({ params, request, response }: HttpContext) {
    logger.info('Creating sub category for category ID: %d', params.category_id, request.body())
    const validateCategoryId = z.coerce.number().int().positive().safeParse(params.category_id)
    const validateRequest = z
      .object({
        name: z.string().min(1).max(255),
      })
      .safeParse(request.body())

    if (!validateCategoryId.success) {
      logger.error('Invalid category ID: %o', params.category_id)
      return response.badRequest({ error: 'Invalid category ID' })
    }

    if (!validateRequest.success) {
      logger.error('Invalid request body: %o', request.body())
      return response.badRequest(validateRequest.error)
    }

    const subCategory = await this.subCategories.createSubCategory(
      validateRequest.data.name,
      validateCategoryId.data
    )

    return response.created({ data: subCategory })
  }

  async update({ params, request, response }: HttpContext) {
    logger.info('Updating sub category ID: %d with data: %o', params.id, request.body())
    const validateSubCategoryId = z.coerce.number().int().positive().safeParse(params.id)
    const validateRequest = z
      .object({
        name: z.string().min(1).max(255),
      })
      .safeParse(request.body())

    if (!validateSubCategoryId.success) {
      logger.error('Invalid sub category ID: %o', params.id)
      return response.badRequest({ error: 'Invalid sub category ID' })
    }

    if (!validateRequest.success) {
      logger.error('Invalid request body: %o', request.body())
      return response.badRequest(validateRequest.error)
    }

    const result = await this.subCategories.updateSubCategoryName(
      validateSubCategoryId.data,
      validateRequest.data.name
    )

    return response.ok(result.serialize())
  }

  async destroy({ params, response }: HttpContext) {
    logger.info('Deleting sub category ID: %d', params.id)
    const validateSubCategoryId = z.coerce.number().int().positive().safeParse(params.id)

    if (!validateSubCategoryId.success) {
      logger.error('Invalid sub category ID: %o', params.id)
      return response.badRequest({ error: 'Invalid sub category ID' })
    }

    const result = await this.subCategories.deleteSubCategory(validateSubCategoryId.data)

    if (result instanceof Error) {
      return response.notFound({ error: result.message })
    }

    return response.noContent()
  }
}
