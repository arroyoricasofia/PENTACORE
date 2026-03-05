import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import BudgetingService from '#services/budgeting_service'
import logger from '@adonisjs/core/services/logger'
import { BudgetingIndexRequestSchema, BudgetingRequestSchema } from '@pentacore/validators'
import { z } from 'zod'

@inject()
export default class BudgetingsController {
  constructor(protected Budgeting: BudgetingService) {}

  async index({ request, response }: HttpContext) {
    logger.info('retrieving budgetings', request.body())
    const validateRequest = BudgetingIndexRequestSchema.safeParse(request.qs())

    if (!validateRequest.success) {
      logger.error('Invalid budgeting index request parameters', validateRequest.error)
      return response.badRequest(validateRequest.error)
    }

    const budgetings = await this.Budgeting.budgetingIndex(validateRequest.data)
    return response.ok({ data: budgetings })
  }

  async store({ request, response }: HttpContext) {
    logger.info('Creating new budgeting with request data', request.body())
    const validateRequest = BudgetingRequestSchema.safeParse(request.body())

    if (!validateRequest.success) {
      logger.error('Invalid budgeting creation request parameters', validateRequest.error)
      return response.badRequest(validateRequest.error)
    }

    try {
      const newBudgeting = await this.Budgeting.createBudgetingAudit(validateRequest.data)
      logger.info('Successfully created new budgeting', { budgetingId: newBudgeting.id })
      return response.created({ data: newBudgeting })
    } catch (error) {
      logger.error('Error creating new budgeting', error)
      return response.internalServerError({ message: 'Failed to create budgeting' })
    }
  }

  async show({ params, response }: HttpContext) {
    logger.info('Retrieving budgeting details with parameters', params)
    const validateId = z.coerce.number().positive().safeParse(params.id)

    if (!validateId.success) {
      logger.error('Invalid budgeting ID provided', validateId.error)
      return response.badRequest(validateId.error)
    }

    const budgetingDetails = await this.Budgeting.getBudgeting(params.id)

    if (!budgetingDetails) {
      logger.warn('Budgeting not found with ID', { budgetingId: params.id })
      return response.notFound({ message: 'Budgeting not found' })
    }

    return response.ok({ data: budgetingDetails })
  }

  async update({ params, request, response }: HttpContext) {
    logger.info('Updating budgeting with parameters and request data', {
      params,
      requestData: request.body(),
    })
    const validateId = z.coerce.number().positive().safeParse(params.id)
    const validateRequest = BudgetingRequestSchema.safeParse(request.body())

    if (!validateId.success) {
      logger.error('Invalid budgeting ID provided', validateId.error)
      return response.badRequest(validateId.error)
    }

    if (!validateRequest.success) {
      logger.error('Invalid budgeting update request parameters', validateRequest.error)
      return response.badRequest(validateRequest.error)
    }

    try {
      const updatedBudgeting = await this.Budgeting.updateBudgetingAudit(
        params.id,
        validateRequest.data
      )
      logger.info('Successfully updated budgeting', { budgetingId: params.id })
      return response.ok({ data: updatedBudgeting })
    } catch (error) {
      logger.error('Error updating budgeting', error)
      return response.internalServerError({ message: 'Failed to update budgeting' })
    }
  }

  async destroy({ params, response }: HttpContext) {
    logger.info('Deleting budgeting with parameters', params)
    const validateId = z.coerce.number().positive().safeParse(params.id)

    if (!validateId.success) {
      logger.error('Invalid budgeting ID provided', validateId.error)
      return response.badRequest(validateId.error)
    }

    try {
      await this.Budgeting.deleteBudgeting(params.id)
      logger.info('Successfully deleted budgeting', { budgetingId: params.id })
      return response.noContent()
    } catch (error) {
      logger.error('Error deleting budgeting', error)
      return response.internalServerError({ message: 'Failed to delete budgeting' })
    }
  }
}
