import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import BudgetingService from '#services/budgeting_service'
import { BudgetingIndexRequestSchema, BudgetingRequestSchema } from '@pentacore/validators'
import { z } from 'zod'
import UnifiedPolicy from '#policies/unified_policy'
import { PermissionAction } from '@pentacore/models'

@inject()
export default class BudgetingsController {
  constructor(protected Budgeting: BudgetingService) {}

  async index({ logger, request, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.BUDGET_READ)
    logger.trace('retrieving budgetings', request.body())
    const validateRequest = BudgetingIndexRequestSchema.safeParse(request.qs())

    if (!validateRequest.success) {
      logger.warn('Invalid budgeting index request parameters', validateRequest.error.message)
      return response.badRequest(validateRequest.error.message)
    }

    const budgetings = await this.Budgeting.budgetingIndex(validateRequest.data)
    return response.ok({ data: budgetings })
  }

  async summary({ logger, request, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.BUDGET_READ)
    const qs = request.qs()
    logger.trace('Retrieving budgeting summary', qs)

    const dateRange =
      qs.fromDate && qs.toDate
        ? { fromDate: String(qs.fromDate), toDate: String(qs.toDate) }
        : undefined
    const summary = await this.Budgeting.getSummary(dateRange)
    return response.ok({ data: summary })
  }

  async store(ctx: HttpContext) {
    const { logger, request, response, bouncer, auth } = ctx
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.BUDGET_MANAGE)
    logger.trace('Creating new budgeting with request data', request.body())
    const validateRequest = BudgetingRequestSchema.safeParse(request.body())

    if (!validateRequest.success) {
      logger.warn('Invalid budgeting creation request parameters', validateRequest.error.message)
      return response.badRequest(validateRequest.error.message)
    }

    try {
      const newBudgeting = await this.Budgeting.createBudgetingAudit(
        validateRequest.data,
        undefined,
        auth.user,
        ctx
      )
      logger.info('Successfully created new budgeting', { budgetingId: newBudgeting.id })
      return response.created({ data: newBudgeting })
    } catch (error) {
      logger.error('Error creating new budgeting', error)
      return response.internalServerError({ message: 'Failed to create budgeting' })
    }
  }

  async show({ logger, params, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.BUDGET_READ)
    logger.trace('Retrieving budgeting details with parameters', params)
    const validateId = z.coerce.number().positive().safeParse(params.id)

    if (!validateId.success) {
      logger.warn('Invalid budgeting ID provided', validateId.error.message)
      return response.badRequest(validateId.error.message)
    }

    const budgetingDetails = await this.Budgeting.getBudgeting(params.id)

    if (!budgetingDetails) {
      logger.warn('Budgeting not found with ID', { budgetingId: params.id })
      return response.notFound({ message: 'Budgeting not found' })
    }

    return response.ok({ data: budgetingDetails })
  }

  async update({ logger, params, request, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.BUDGET_MANAGE)
    logger.trace('Updating budgeting with parameters and request data', {
      params,
      requestData: request.body(),
    })
    const validateId = z.coerce.number().positive().safeParse(params.id)
    const validateRequest = BudgetingRequestSchema.safeParse(request.body())

    if (!validateId.success) {
      logger.warn('Invalid budgeting ID provided', validateId.error.message)
      return response.badRequest(validateId.error.message)
    }

    if (!validateRequest.success) {
      logger.warn('Invalid budgeting update request parameters', validateRequest.error.message)
      return response.badRequest(validateRequest.error.message)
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

  async destroy({ logger, params, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.BUDGET_MANAGE)
    logger.trace('Deleting budgeting with parameters', params)
    const validateId = z.coerce.number().positive().safeParse(params.id)

    if (!validateId.success) {
      logger.warn('Invalid budgeting ID provided', validateId.error.message)
      return response.badRequest(validateId.error.message)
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
