import Supplier from '#models/supplier'
import logger from '@adonisjs/core/services/logger'
import type {
  CreateSupplierRequest,
  SuppliersIndexRequest,
  UpdateSupplierRequest,
} from '@pentacore/validators'
import { AddressService } from '#services/address_service'
import { inject } from '@adonisjs/core'
import db from '@adonisjs/lucid/services/db'
import AuditService from '#services/audit_service'
import User from '#models/user'
import type { HttpContext } from '@adonisjs/core/http'
import {
  InventoryOrderStatus,
  PurchaseOrderType,
  type Supplier as SupplierDto,
  type SupplierPerformanceMetrics,
} from '@pentacore/models'
import PurchaseOrder from '#models/purchase_order'
import { DateTime } from 'luxon'

function toDateTime(val: unknown): DateTime | null {
  if (!val) return null
  if (DateTime.isDateTime(val)) return val
  if (val instanceof Date) return DateTime.fromJSDate(val)
  if (typeof val === 'string') return DateTime.fromISO(val)
  if (typeof val === 'number') return DateTime.fromMillis(val)
  return null
}

@inject()
export default class SupplerService {
  constructor(
    protected address: AddressService,
    protected audit: AuditService
  ) {}
  public async getSuppliers(request: SuppliersIndexRequest) {
    logger.info(`Fetching suppliers`, request)

    const suppliers = Supplier.query().preload('address', (a) => {
      a.preload('country')
    })

    if (request.includeDeleted) {
      suppliers.withScopes((s) => s.ignoreDeleted())
    }

    if (request.type) {
      suppliers.where('purchase_type', request.type)
    }

    if (request.query) {
      const q = `%${request.query.trim()}%`
      suppliers.where((subQuery) => {
        subQuery.whereILike('name', q).orWhereILike('email', q).orWhereILike('phone_number', q)
      })
    }

    const paginatedSuppliers = await suppliers.paginate(request.page, 10)

    logger.info('retrieved suppliers', suppliers)
    return paginatedSuppliers
  }

  public async getSuppliersNames({ type }: { type?: PurchaseOrderType }) {
    logger.info(`Fetching suppliersNames`)

    const query = Supplier.query().select('id', 'name', 'purchase_type')

    if (type) {
      query.where('purchase_type', type)
    }

    const suppliers = await query

    logger.info('Successfully retrieved suppliers names')
    return suppliers
  }

  public async getSupplierById(id: string) {
    logger.info('Fetching supplier with id', { id })
    const supplier = await Supplier.query()
      .where('id', id)
      .preload('address', (a) => {
        a.preload('country')
      })
      .firstOrFail()

    const metricsMap = await this.getMetricsForSuppliers([id])
    const metrics = metricsMap.get(id) ?? null

    logger.info('retrieved supplier', { id: supplier.id, hasMetrics: Boolean(metrics) })
    return {
      ...supplier.toJSON(),
      metrics,
    } as unknown as SupplierDto & { metrics: SupplierPerformanceMetrics | null }
  }

  public async getMetricsForSuppliers(
    supplierIds: string[]
  ): Promise<Map<string, SupplierPerformanceMetrics | null>> {
    if (supplierIds.length === 0) return new Map()

    const purchaseOrders = await PurchaseOrder.query()
      .whereIn('supplierId', supplierIds)
      .preload('inventoryOrder', (ioQuery) => {
        ioQuery.preload('items')
      })

    const ordersBySupplier = new Map<string, any[]>()
    for (const po of purchaseOrders) {
      if (!po.supplierId) continue
      const io = po.inventoryOrder
      if (!io) continue
      if (
        io.receivedAt !== null ||
        io.status === InventoryOrderStatus.RECEIVED ||
        io.status === InventoryOrderStatus.COMPLETED
      ) {
        const list = ordersBySupplier.get(po.supplierId) || []
        list.push(po)
        ordersBySupplier.set(po.supplierId, list)
      }
    }

    const metricsMap = new Map<string, SupplierPerformanceMetrics | null>()
    for (const id of supplierIds) {
      const completed = ordersBySupplier.get(id) || []
      metricsMap.set(id, this.computePerformanceMetrics(completed))
    }
    return metricsMap
  }

  public computePerformanceMetrics(completedOrders: any[]): SupplierPerformanceMetrics | null {
    if (!completedOrders || completedOrders.length === 0) {
      return null
    }

    const leadTimes: number[] = []
    const deviations: number[] = []
    let onTimeOrdersCount = 0
    let totalExpectedUnits = 0
    let goodUnitsCount = 0
    let damagedUnitsCount = 0
    let semiDamagedUnitsCount = 0
    let missingUnitsCount = 0

    for (const po of completedOrders) {
      const io = po.inventoryOrder
      if (!io) continue
      const rawActualReceived = io.receivedAt || io.completedAt || io.updatedAt
      const actualReceived = toDateTime(rawActualReceived) || DateTime.now()
      const rawPoCreated = po.createdAt || actualReceived
      const poCreated = toDateTime(rawPoCreated) || actualReceived

      // Actual Lead Time in days
      const leadTimeDays = Math.max(0, actualReceived.diff(poCreated, 'days').as('days'))
      leadTimes.push(leadTimeDays)

      // Expected delivery date and deviation
      const expectedDate = toDateTime(io.expectedDeliveryDate)

      if (expectedDate) {
        const deviationDays = actualReceived
          .startOf('day')
          .diff(expectedDate.startOf('day'), 'days').days
        deviations.push(deviationDays)
        if (actualReceived.startOf('day') <= expectedDate.startOf('day')) {
          onTimeOrdersCount++
        }
      } else {
        deviations.push(0)
        onTimeOrdersCount++
      }

      // Quality and item discrepancies
      if (io.items && io.items.length > 0) {
        for (const item of io.items) {
          const exp = Number(item.expectedAmount || 0)
          const good = Number(item.received || 0)
          const damaged = Number(item.receivedDamaged || 0)
          const semi = Number(item.receivedSemiDamaged || 0)

          totalExpectedUnits += exp
          goodUnitsCount += good
          damagedUnitsCount += damaged
          semiDamagedUnitsCount += semi

          const shortage = Math.max(0, exp - (good + damaged + semi))
          missingUnitsCount += shortage
        }
      }
    }

    const completedOrdersCount = completedOrders.length
    const avgLeadTimeDays =
      leadTimes.length > 0
        ? Math.round((leadTimes.reduce((a, b) => a + b, 0) / leadTimes.length) * 10) / 10
        : 0
    const minLeadTimeDays = leadTimes.length > 0 ? Math.round(Math.min(...leadTimes) * 10) / 10 : 0
    const maxLeadTimeDays = leadTimes.length > 0 ? Math.round(Math.max(...leadTimes) * 10) / 10 : 0

    const avgLeadTimeDeviationDays =
      deviations.length > 0
        ? Math.round((deviations.reduce((a, b) => a + b, 0) / deviations.length) * 10) / 10
        : 0
    const minDelayDays = deviations.length > 0 ? Math.round(Math.min(...deviations) * 10) / 10 : 0
    const maxDelayDays = deviations.length > 0 ? Math.round(Math.max(...deviations) * 10) / 10 : 0

    const lateOrdersCount = Math.max(0, completedOrdersCount - onTimeOrdersCount)
    const onTimeDeliveryRate =
      completedOrdersCount > 0
        ? Math.round((onTimeOrdersCount / completedOrdersCount) * 1000) / 10
        : 0

    const acceptedQualityRate =
      totalExpectedUnits > 0
        ? Math.min(100, Math.round((goodUnitsCount / totalExpectedUnits) * 1000) / 10)
        : 100

    return {
      completedOrdersCount,
      totalExpectedUnits,
      avgLeadTimeDays,
      minLeadTimeDays,
      maxLeadTimeDays,
      avgLeadTimeDeviationDays,
      minDelayDays,
      maxDelayDays,
      onTimeDeliveryRate,
      onTimeOrdersCount,
      lateOrdersCount,
      acceptedQualityRate,
      goodUnitsCount,
      damagedUnitsCount,
      semiDamagedUnitsCount,
      missingUnitsCount,
    }
  }

  public async createSupplier(request: CreateSupplierRequest, actor?: User, ctx?: HttpContext) {
    logger.info('Creating supplier with data', request)
    const trx = await db.transaction()
    try {
      const supplier = await Supplier.create(
        {
          name: request.name,
          email: request.email,
          phoneNumber: request.phoneNumber,
          purchaseType: request.type,
        },
        { client: trx }
      )

      if (request.address) {
        logger.info('Creating supplier with address', request.address)
        const address = await this.address.createAddress(request.address)

        supplier.useTransaction(trx).addressId = address.id
      }

      await supplier.save()
      await trx.commit()

      if (actor) {
        await this.audit.log(actor, {
          event: 'supplier.created',
          auditableType: 'Supplier',
          auditableId: supplier.id,
          newValues: supplier.toJSON(),
          ctx,
        })
      }

      return supplier
    } catch (error) {
      logger.error('Error creating supplier', { error })
      await trx.rollback()
      throw error
    }
  }

  public async updateSupplier(
    id: string,
    request: UpdateSupplierRequest,
    actor?: User,
    ctx?: HttpContext
  ) {
    logger.info('Updating supplier with data', { id, request })
    const supplier = await Supplier.findOrFail(id)
    const oldValues = supplier.toJSON()
    const trx = await db.transaction()

    try {
      supplier.merge({
        name: request.name,
        email: request.email,
      })

      if (request.type) {
        supplier.purchaseType = request.type
      }

      if (request.phoneNumber) {
        supplier.phoneNumber = request.phoneNumber
      }

      if (request.address) {
        logger.info('Updating supplier address', request.address)
        let address
        if (supplier.addressId) {
          await this.address.updateAddress(supplier.addressId, request.address)
        } else {
          address = await this.address.createAddress(request.address)
          supplier.addressId = address.id
        }
      }
      await supplier.save()
      await trx.commit()

      if (actor) {
        await this.audit.log(actor, {
          event: 'supplier.updated',
          auditableType: 'Supplier',
          auditableId: supplier.id,
          oldValues,
          newValues: supplier.toJSON(),
          ctx,
        })
      }

      return supplier
    } catch (error) {
      logger.error('Error updating supplier', { error })
      await trx.rollback()
      throw error
    }
  }

  public async deleteSupplier(id: number, actor?: User, ctx?: HttpContext) {
    logger.info('Deleting supplier with id', { id })

    const supplier = await Supplier.findOrFail(id)
    const oldValues = supplier.toJSON()
    await supplier.softDelete()

    if (actor) {
      await this.audit.log(actor, {
        event: 'supplier.deleted',
        auditableType: 'Supplier',
        auditableId: supplier.id,
        oldValues,
        ctx,
      })
    }
  }

  /**
   * Adjusts the credit balance for a supplier by `amount`.
   * Positive `amount` → adds credit.
   * Negative `amount` → deducts credit (floored at 0; never goes below zero).
   */
  public async adjustCredit(
    id: string,
    amount: number,
    actor?: User,
    ctx?: HttpContext
  ): Promise<Supplier> {
    logger.info('Adjusting supplier credit', { id, amount })

    const supplier = await Supplier.findOrFail(id)
    const oldValues = supplier.toJSON()
    const current = Number(supplier.credit) || 0
    supplier.credit = Math.max(0, current + amount)
    await supplier.save()

    if (actor) {
      await this.audit.log(actor, {
        event: 'supplier.credit_adjusted',
        auditableType: 'Supplier',
        auditableId: supplier.id,
        oldValues,
        newValues: supplier.toJSON(),
        ctx,
      })
    }

    logger.info('Supplier credit adjusted', {
      id,
      previous: current,
      adjustment: amount,
      next: supplier.credit,
    })

    return supplier
  }
}
