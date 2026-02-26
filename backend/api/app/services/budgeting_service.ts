import { type BudgetingIndexRequest, type BudgetingRequest } from '@pentacore/validators'
import logger from '@adonisjs/core/services/logger'
import { BudgetingValueType } from '@pentacore/models'
import Budgeting from '#models/budgeting'
import { type TransactionClientContract } from '@adonisjs/lucid/types/database'
import db from '@adonisjs/lucid/services/db'

export default class BudgetingService {
  async budgetingIndex(request: BudgetingIndexRequest) {
    logger.info('Fetching all budgetings')

    const query = Budgeting.query().select(
      'id',
      'name',
      'amount',
      'category',
      'minValue',
      'maxValue',
      'type',
      'value'
    )

    if (request.categories) {
      query.whereIn('category', request.categories)
    }

    if (request.type) {
      query.where('type', request.type)
    }

    if (request.valueType) {
      query.where('value', request.valueType)
    }

    if (request.date) {
      if (!request.date.fromDate || !request.date.toDate) {
        logger.warn('Invalid date range provided, skipping date filter')
        throw Error(`Invalid date range provided, skipping date filter`)
      }
      query.whereBetween('created_at', [request.date.fromDate, request.date.toDate])
    }

    const budgetings = await query.paginate(request.page, 10)
    logger.info(`Fetched ${budgetings.total} budgetings`)
    return budgetings
  }

  async createBudgetingAudit(request: BudgetingRequest, ctx?: TransactionClientContract) {
    logger.info('Creating budgeting audit', request)
    const trx = ctx || (await db.transaction())

    try {
      if (request.valueType === BudgetingValueType.RANGE) {
        logger.info(`Budgeting with range from ${request.min_amount} to ${request.max_amount}`)
        return await Budgeting.create(
          {
            name: request.name,
            type: request.type,
            category: request.category,
            value: request.valueType,
            minValue: request.min_amount,
            maxValue: request.max_amount,
            amount: null,
          },
          { client: trx }
        )
      }

      logger.info('Creating budgeting fixed value audit', request)
      const budgeting = await Budgeting.create(
        {
          name: request.name,
          type: request.type,
          category: request.category,
          value: request.valueType,
          amount: request.amount,
          minValue: null,
          maxValue: null,
        },
        { client: trx }
      )

      if (!ctx) {
        await trx.commit()
      }
      logger.info(`Budgeting created successfully with id ${budgeting.id}`)
      return budgeting
    } catch (error) {
      logger.error('Error creating budgeting audit', error)
      if (!ctx) {
        await trx.rollback()
      }
      throw error
    }
  }

  async getBudgeting(budgetingId: number) {
    logger.info(`Retrieving budgeting with id ${budgetingId}`)
    const budgeting = await Budgeting.find(budgetingId)
    if (!budgeting) {
      logger.warn(`Budgeting with id ${budgetingId} not found`)
      throw new Error('Budgeting not found')
    }

    logger.info(`Budgeting with id ${budgetingId} retrieved successfully`)
    return budgeting
  }

  async updateBudgetingAudit(budgetingId: number, request: BudgetingRequest) {
    logger.info(`Updating budgeting with id ${budgetingId}`, request)
    const trx = await db.transaction()
    const budgeting = await Budgeting.findOrFail(budgetingId, { client: trx })

    try {
      if (request.valueType === BudgetingValueType.RANGE) {
        logger.info(
          `Updating budgeting with range from ${request.min_amount} to ${request.max_amount}`
        )
        budgeting.useTransaction(trx).merge({
          name: request.name,
          type: request.type,
          category: request.category,
          value: request.valueType,
          minValue: request.min_amount,
          maxValue: request.max_amount,
          amount: null,
        })
      } else {
        logger.info('Updating budgeting fixed value', request)
        budgeting.useTransaction(trx).merge({
          name: request.name,
          type: request.type,
          category: request.category,
          value: request.valueType,
          amount: request.amount,
          minValue: null,
          maxValue: null,
        })
      }

      await trx.commit()
      logger.info(`Budgeting with id ${budgetingId} updated successfully`)
      return budgeting
    } catch (error) {
      logger.error(`Error updating budgeting with id ${budgetingId}`, error)
      await trx.rollback()
      throw error
    }
  }

  async deleteBudgeting(budgetingId: string, ctx?: TransactionClientContract) {
    logger.info(`Deleting budgeting with id ${budgetingId}`)
    const budgeting = await Budgeting.find(budgetingId, { client: ctx })
    if (!budgeting) {
      logger.warn(`Budgeting with id ${budgetingId} not found`)
      throw new Error('Budgeting not found')
    }
    await budgeting.delete()
    logger.info(`Budgeting with id ${budgetingId} deleted successfully`)
  }
}
