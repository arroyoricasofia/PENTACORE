import { type BudgetingIndexRequest, type BudgetingRequest } from '@pentacore/validators'
import logger from '@adonisjs/core/services/logger'
import {
  BudgetingType,
  BudgetingValueType,
  CustomerOrderStatus,
  RefundRequestStatus,
} from '@pentacore/models'
import Budgeting from '#models/budgeting'
import CustomerOrder from '#models/customer_order'
import RefundRequest from '#models/refund_request'
import { type TransactionClientContract } from '@adonisjs/lucid/types/database'
import db from '@adonisjs/lucid/services/db'
import AuditService from '#services/audit_service'
import type User from '#models/user'
import { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'

@inject()
export default class BudgetingService {
  constructor(protected audit: AuditService) {}
  async budgetingIndex(request: BudgetingIndexRequest) {
    logger.info('Fetching all budgetings')

    const query = Budgeting.query()
      .select(
        'id',
        'name',
        'amount',
        'category',
        'minValue',
        'maxValue',
        'type',
        'value',
        'description',
        'created_at',
        'updated_at'
      )
      .orderBy('created_at', 'desc')

    if (request.categories && request.categories.length > 0) {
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

  async getSummary(dateRange?: { fromDate?: string; toDate?: string }) {
    logger.info('Calculating budgeting summary', dateRange)

    // 1. Gross paid sales (exclude cancelled / cancel requested)
    const salesQuery = CustomerOrder.query()
      .where('is_payment_approved', true)
      .where((subQuery) => {
        subQuery
          .whereNull('latest_status')
          .orWhereNotIn('latest_status', [
            CustomerOrderStatus.CANCELLED,
            CustomerOrderStatus.CANCEL_REQUESTED,
          ])
      })
    if (dateRange?.fromDate && dateRange?.toDate) {
      salesQuery.whereBetween('created_at', [dateRange.fromDate, dateRange.toDate])
    }
    const salesResult = await salesQuery.sum('total_amount as total')
    const grossSalesRevenue = Number(salesResult[0]?.$extras?.total || 0)

    // 2. Completed refund deductions
    const refundQuery = RefundRequest.query().where('status', RefundRequestStatus.COMPLETED)
    if (dateRange?.fromDate && dateRange?.toDate) {
      refundQuery.whereBetween('created_at', [dateRange.fromDate, dateRange.toDate])
    }
    const refundResult = await refundQuery.sum('total_refund as total')
    const totalRefunds = Number(refundResult[0]?.$extras?.total || 0)

    // 3. Manual income & expenses from budgetings ledger
    const baseQuery = Budgeting.query()
    if (dateRange?.fromDate && dateRange?.toDate) {
      baseQuery.whereBetween('created_at', [dateRange.fromDate, dateRange.toDate])
    }

    const rows = await baseQuery.select('type', 'amount', 'value', 'minValue', 'maxValue')

    let otherIncome = 0
    let totalExpenses = 0

    for (const row of rows) {
      const amt = Number(row.amount) || 0
      if (row.type === BudgetingType.INCOME) {
        otherIncome += amt > 0 ? amt : 0
      } else if (row.type === BudgetingType.EXPENSE) {
        totalExpenses += Math.abs(amt)
      }
    }

    // 4. Aggregation
    const netSalesRevenue = Math.max(0, grossSalesRevenue - totalRefunds)
    const totalRevenue = netSalesRevenue + otherIncome
    const netIncome = totalRevenue - totalExpenses

    return {
      salesRevenue: Number(netSalesRevenue.toFixed(2)),
      otherIncome: Number(otherIncome.toFixed(2)),
      totalRevenue: Number(totalRevenue.toFixed(2)),
      totalExpenses: Number(totalExpenses.toFixed(2)),
      netIncome: Number(netIncome.toFixed(2)),
    }
  }

  async createBudgetingAudit(
    request: BudgetingRequest,
    ctx?: TransactionClientContract,
    actor?: User,
    httpCtx?: HttpContext
  ) {
    logger.info('Creating budgeting audit', request)
    const trx = ctx || (await db.transaction())

    try {
      let budgeting: Budgeting
      if (request.valueType === BudgetingValueType.RANGE) {
        logger.info(`Budgeting with range from ${request.min_amount} to ${request.max_amount}`)
        budgeting = await Budgeting.create(
          {
            name: request.name,
            type: request.type,
            category: request.category,
            value: request.valueType,
            minValue: request.min_amount,
            maxValue: request.max_amount,
            amount: null,
            description: request.description ?? null,
          },
          { client: trx }
        )
      } else {
        logger.info('Creating budgeting fixed value audit', request)
        budgeting = await Budgeting.create(
          {
            name: request.name,
            type: request.type,
            category: request.category,
            value: request.valueType,
            amount: request.amount,
            minValue: null,
            maxValue: null,
            description: request.description ?? null,
          },
          { client: trx }
        )
      }

      if (!ctx) {
        await trx.commit()
      }
      logger.info(`Budgeting created successfully with id ${budgeting.id}`)

      if (actor) {
        await this.audit.log(actor, {
          event: 'budgeting.created',
          auditableType: 'Budgeting',
          auditableId: budgeting.id.toString(),
          newValues: budgeting.toJSON(),
          ctx: httpCtx,
        })
      }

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

  async updateBudgetingAudit(
    budgetingId: number,
    request: BudgetingRequest,
    actor?: User,
    httpCtx?: HttpContext
  ) {
    logger.info(`Updating budgeting with id ${budgetingId}`, request)
    const trx = await db.transaction()
    const budgeting = await Budgeting.findOrFail(budgetingId, { client: trx })
    const oldValues = budgeting.toJSON()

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
          description: request.description ?? null,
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
          description: request.description ?? null,
        })
      }

      await budgeting.save()
      await trx.commit()
      logger.info(`Budgeting with id ${budgetingId} updated successfully`)

      if (actor) {
        await this.audit.log(actor, {
          event: 'budgeting.updated',
          auditableType: 'Budgeting',
          auditableId: budgeting.id.toString(),
          oldValues,
          newValues: budgeting.toJSON(),
          ctx: httpCtx,
        })
      }

      return budgeting
    } catch (error) {
      logger.error(`Error updating budgeting with id ${budgetingId}`, error)
      await trx.rollback()
      throw error
    }
  }

  async deleteBudgeting(
    budgetingId: string,
    ctx?: TransactionClientContract,
    actor?: User,
    httpCtx?: HttpContext
  ) {
    logger.info(`Deleting budgeting with id ${budgetingId}`)
    const budgeting = await Budgeting.find(budgetingId, { client: ctx })
    if (!budgeting) {
      logger.warn(`Budgeting with id ${budgetingId} not found`)
      throw new Error('Budgeting not found')
    }
    const oldValues = budgeting.toJSON()
    await budgeting.delete()
    logger.info(`Budgeting with id ${budgetingId} deleted successfully`)

    if (actor) {
      await this.audit.log(actor, {
        event: 'budgeting.deleted',
        auditableType: 'Budgeting',
        auditableId: budgeting.id.toString(),
        oldValues,
        ctx: httpCtx,
      })
    }
  }
}
