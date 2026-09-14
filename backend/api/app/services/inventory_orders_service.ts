import { inject } from '@adonisjs/core'
import { Exception } from '@adonisjs/core/exceptions'
import { DateTime } from 'luxon'
import StocksService from '#services/stocks_service'
import FulfillmentService from '#services/fulfillment_service'
import {
  ConfirmInventoryOrderItem,
  InventoryOrderIndexRequest,
  InventoryOrderItemRequest,
  ConfirmDiscrepancyReport,
} from '@pentacore/validators'
import {
  DiscrepancyReportStatus,
  InventoryOrderStatus,
  InventoryOrderType,
  ReceivingStatus,
  ReceivingType,
  StockMovementReference,
  StockMovementTransaction,
  SupplyType,
  WarehouseScope,
  FileResourceType,
} from '@pentacore/models'
import { TransactionClientContract } from '@adonisjs/lucid/types/database'
import logger from '@adonisjs/core/services/logger'
import User from '#models/user'
import File from '#models/file'
import db from '@adonisjs/lucid/services/db'
import InventoryOrder from '#models/inventory_order'
import Variation from '#models/variation'
import DiscrepancyReport from '#models/discrepancy_report'
import DiscrepancyReportItem from '#models/discrepancy_report_item'
import { BatchSource } from '#services/warehouse_stock_batch_service'
import AuditService from '#services/audit_service'
import { NotificationsService } from '#services/notifications_service'
import { RefundRequestsService } from '#services/refund_requests_service'
import { DiscrepancyReportsService } from '#services/discrepancy_reports_service'
import { FilesService } from '#services/files_service'
import type { HttpContext } from '@adonisjs/core/http'

@inject()
export default class InventoryOrdersService {
  constructor(
    protected stocks: StocksService,
    protected fulfillment: FulfillmentService,
    protected audit: AuditService,
    protected notifications: NotificationsService,
    protected refundRequests: RefundRequestsService,
    protected discrepancyReports: DiscrepancyReportsService,
    protected filesService: FilesService
  ) {}
  async inventoryOrdersIndex(request: InventoryOrderIndexRequest, user: User) {
    logger.info('Fetching inventory orders with filters:', { ...request, userId: user.id })
    const query = InventoryOrder.query()

    const isRestricted = user.warehouseScope === WarehouseScope.SPECIFIC
    const allowedIds = (((user as any).warehouses as { id: string }[]) ?? []).map((w) => w.id)

    if (isRestricted) {
      if (request.warehouseId) {
        if (!allowedIds.includes(request.warehouseId)) {
          throw new Error('Access denied to requested warehouse')
        }
        query.where('warehouse_id', request.warehouseId)
      } else {
        query.whereIn('warehouse_id', allowedIds)
      }
    } else if (request.warehouseId) {
      query.where('warehouse_id', request.warehouseId)
    }

    const pageSize = request.pageSize
    query
      .orderByRaw(
        `
        CASE status
          WHEN 'pending' THEN 1
          WHEN 'received' THEN 2
          WHEN 'shipped' THEN 3
          WHEN 'completed' THEN 4
          WHEN 'cancelled' THEN 5
          ELSE 6
        END ASC
      `
      )
      .orderBy('created_at', 'desc')

    if (request.type) {
      query.where('type', request.type)
    }
    if (request.status) {
      if (Array.isArray(request.status)) {
        query.whereIn('status', request.status)
      } else {
        query.where('status', request.status)
      }
    }
    if (request.name) {
      query.whereILike('name', `%${request.name}%`)
    }

    if (request.from) {
      query.where('created_at', '>=', request.from)
    }
    if (request.to) {
      query.where('created_at', '<=', request.to)
    }

    try {
      const orders = await query
        .preload('warehouse')
        .preload('purchaseOrder', (poQuery) => {
          poQuery.preload('supplier')
        })
        .preload('transferOrder', (toQuery) => {
          toQuery.preload('fromWarehouse')
        })
        .paginate(request.page, pageSize)

      logger.info('Inventory orders fetched successfully')
      return orders
    } catch (error) {
      logger.error('Error fetching inventory orders:', error)
      throw error
    }
  }

  async getPendingCount(user: User): Promise<number> {
    const query = InventoryOrder.query().where('status', InventoryOrderStatus.PENDING)

    if (user.warehouseScope === WarehouseScope.SPECIFIC) {
      const allowedIds = (((user as any).warehouses as { id: string }[]) ?? []).map((w) => w.id)
      query.whereIn('warehouse_id', allowedIds)
    }

    const result = await query.count('* as total').first()
    return Number(result?.$extras.total ?? 0)
  }

  async createInventoryOrder(
    createdBy: string,
    type: InventoryOrderType,
    expectedDeliveryDate: Date,
    items: InventoryOrderItemRequest[],
    name: string | undefined = undefined,
    note?: string,
    warehouseId?: string,
    transaction?: TransactionClientContract,
    actor?: User,
    ctx?: HttpContext
  ) {
    const startedAt = Date.now()
    const ownsTransaction = !transaction

    logger.info('Inventory order create requested', {
      createdBy,
      type,
      expectedDeliveryDate,
      warehouseId,
      itemCount: items.length,
      hasName: Boolean(name),
      hasNote: Boolean(note),
      ownsTransaction,
    })

    if (type === InventoryOrderType.TRANSFER) {
      name = `TO-${DateTime.now().toFormat('yyyyMMdd-HHmmss')}`
      logger.info('Inventory order create generated transfer name', { name })
    } else if (type === InventoryOrderType.PURCHASE && !name) {
      logger.error('Inventory order create rejected: purchase order missing name', {
        createdBy,
        warehouseId,
      })
      throw new Exception('A Proforma Invoice Number is required for Purchase Orders.', {
        status: 400,
      })
    }

    if (name) {
      logger.info('Inventory order create checking name uniqueness', { name, type })
      const existing = await InventoryOrder.findBy('name', name, { client: transaction })
      if (existing) {
        logger.error('Inventory order create rejected: duplicate name', {
          name,
          type,
          existingOrderId: existing.id,
        })
        throw new Exception(
          type === InventoryOrderType.TRANSFER
            ? 'A transfer order with this auto-generated name already exists. Please try submitting again.'
            : `An order with the Proforma Invoice Number '${name}' already exists. Please use a unique number.`,
          { status: 409 }
        )
      }
    }

    const trx = transaction || (await db.transaction())
    logger.info('Inventory order create transaction ready', {
      ownsTransaction,
      createdBy,
      type,
    })

    const order = await InventoryOrder.create(
      {
        type,
        status: InventoryOrderStatus.PENDING,
        expectedDeliveryDate,
        warehouseId,
        name,
        note,
        createdBy,
      },
      { client: trx }
    )

    logger.info('Inventory order header persisted', {
      inventoryOrderId: order.id,
      type,
      status: order.status,
      warehouseId,
    })

    try {
      // Validate unique variationId + supply pairs
      const uniquePairs = new Set<string>()
      for (const item of items) {
        const pair = `${item.variationId}-${item.supply}`
        if (uniquePairs.has(pair)) {
          throw new Exception(
            `Duplicate items detected: multiple entries for identical product and supply types are not allowed.`,
            { status: 400 }
          )
        }
        uniquePairs.add(pair)
      }

      const itemsData = items.map((item) => ({
        variationId: item.variationId,
        supply: item.supply,
        expectedAmount: item.amount,
      }))

      logger.info('Inventory order items mapped for insert', {
        inventoryOrderId: order.id,
        itemCount: itemsData.length,
      })

      await order.useTransaction(trx).related('items').createMany(itemsData)
      logger.info('Inventory order items persisted', {
        inventoryOrderId: order.id,
        itemCount: itemsData.length,
      })

      if (ownsTransaction) {
        logger.info('Inventory order create committing owned transaction', {
          inventoryOrderId: order.id,
        })
        await trx.commit()
        logger.info('Inventory order create transaction committed', {
          inventoryOrderId: order.id,
          durationMs: Date.now() - startedAt,
        })
      }
    } catch (error) {
      logger.error('Inventory order create failed', {
        createdBy,
        inventoryOrderId: order.id,
        type,
        warehouseId,
        itemCount: items.length,
        ownsTransaction,
        error,
      })

      if (ownsTransaction) {
        logger.info('Inventory order create rolling back owned transaction', {
          inventoryOrderId: order.id,
        })
        await trx.rollback()
        logger.info('Inventory order create transaction rolled back', {
          inventoryOrderId: order.id,
          durationMs: Date.now() - startedAt,
        })
      }
      throw error
    }

    logger.info('Inventory order create completed', {
      inventoryOrderId: order.id,
      durationMs: Date.now() - startedAt,
    })

    if (actor) {
      await this.audit.log(actor, {
        event: 'inventory_order.created',
        auditableType: 'InventoryOrder',
        auditableId: order.id,
        newValues: order.toJSON(),
        ctx,
      })
    }

    return order
  }

  async confirmInventoryOrder(
    inventoryOrderId: string,
    userId: string,
    items: ConfirmInventoryOrderItem[],
    transactionType: StockMovementTransaction,
    referenceType: StockMovementReference,
    referenceId: string,
    staff?: string[],
    note?: string,
    receivedPallets?: number | null,
    warehouseId?: string,
    transaction?: TransactionClientContract,
    actor?: User,
    ctx?: HttpContext,
    discrepancies?: ConfirmDiscrepancyReport[],
    attachmentIds?: string[],
    receivedAt?: Date | string | null
  ) {
    const startedAt = Date.now()
    const ownsTransaction = !transaction

    logger.info('Inventory order confirm requested', {
      inventoryOrderId,
      userId,
      itemCount: items.length,
      receivedPallets,
      transactionType,
      referenceType,
      referenceId,
      hasStaff: Boolean(staff?.length),
      hasNote: Boolean(note),
      ownsTransaction,
    })

    const trx = transaction || (await db.transaction())
    logger.info('Inventory order confirm transaction ready', {
      inventoryOrderId,
      ownsTransaction,
    })

    const order = await InventoryOrder.findOrFail(inventoryOrderId)
    const oldValues = order.toJSON()
    try {
      if (order.type === InventoryOrderType.PURCHASE) {
        await order.load('purchaseOrder')
      } else if (order.type === InventoryOrderType.TRANSFER) {
        await order.load('transferOrder')
      } else if (order.type === InventoryOrderType.RETURN) {
        await order.load('refundRequest')
      }
      await order.load('items')

      const source: BatchSource =
        order.type === InventoryOrderType.PURCHASE
          ? { supplierId: null }
          : order.type === InventoryOrderType.TRANSFER
            ? { sourceWarehouseId: order.transferOrder.fromWarehouseId }
            : { supplierId: null }

      logger.info('Inventory order confirm loaded source context', {
        inventoryOrderId,
        orderType: order.type,
        warehouseId: order.warehouseId,
        source,
      })

      const expectedItems = items.filter(
        (
          item
        ): item is Extract<ConfirmInventoryOrderItem, { receivingType: ReceivingType.EXPECTED }> =>
          item.receivingType === ReceivingType.EXPECTED
      )

      const unexpectedItems = items.filter(
        (
          item
        ): item is Extract<
          ConfirmInventoryOrderItem,
          { receivingType: ReceivingType.UNEXPECTED }
        > => item.receivingType === ReceivingType.UNEXPECTED
      )

      logger.info('Inventory order confirm split items by receiving type', {
        inventoryOrderId,
        expectedItemCount: expectedItems.length,
        unexpectedItemCount: unexpectedItems.length,
      })

      if (note) {
        order.useTransaction(trx).note = note
      }
      if (staff && staff.length > 0) {
        await order.useTransaction(trx).related('staff').sync(staff, false)
      }
      if (warehouseId) {
        order.useTransaction(trx).warehouseId = warehouseId
      }
      if (receivedPallets !== undefined) {
        order.useTransaction(trx).receivedPallets = receivedPallets
      }

      // Map expected items for quick lookup
      const expectedItemsById = new Map(order.items.map((item) => [item.id, item] as const))

      for (const item of expectedItems) {
        const orderItem = expectedItemsById.get(item.itemId)
        if (!orderItem) {
          throw new Exception(`Item ${item.itemId} does not belong to this order`, { status: 400 })
        }

        orderItem.useTransaction(trx).merge({
          received: item.receivedGood || 0,
          receivedDamaged: 0,
          receivedSemiDamaged: 0,
        })
        await orderItem.save()
      }

      if (unexpectedItems.length > 0) {
        const unexpectedItemsData = unexpectedItems.map((item) => ({
          variationId: item.variationId,
          expectedAmount: 0,
          supply: SupplyType.GOOD,
          received: item.receivedGood || 0,
          receivedDamaged: 0,
          receivedSemiDamaged: 0,
        }))
        await order.useTransaction(trx).related('items').createMany(unexpectedItemsData)
      }

      // Build GOOD received totals per variationId
      const goodReceivedByVariation = new Map<number, number>()
      for (const item of items) {
        const varId =
          item.receivingType === ReceivingType.EXPECTED
            ? (expectedItemsById.get(item.itemId)?.variationId ?? 0)
            : item.variationId

        const supplyType =
          item.receivingType === ReceivingType.EXPECTED
            ? (expectedItemsById.get(item.itemId)?.supply ?? SupplyType.GOOD)
            : SupplyType.GOOD

        if (supplyType === SupplyType.GOOD) {
          const curr = goodReceivedByVariation.get(varId) ?? 0
          goodReceivedByVariation.set(varId, curr + (item.receivedGood ?? 0))
        }
      }

      // Receiving positive good stock requires a synchronized supplier-based cost.
      // This is the final safeguard before warehouse stock is increased.
      if (order.type === InventoryOrderType.PURCHASE && goodReceivedByVariation.size > 0) {
        const variationIds = [...goodReceivedByVariation.keys()].filter((id) => id > 0)
        const variations = await Variation.query({ client: trx })
          .whereIn('id', variationIds)
          .select('id', 'buyingPrice')
        const variationsById = new Map(variations.map((variation) => [variation.id, variation]))

        for (const [variationId, receivedGood] of goodReceivedByVariation) {
          if (receivedGood <= 0) continue

          const variation = variationsById.get(variationId)
          if (!variation || !(Number(variation.buyingPrice) > 0)) {
            throw new Exception(
              `A valid supplier buying price is required before receiving good stock for variation ID ${variationId}.`,
              { status: 400 }
            )
          }
        }
      }

      // Validate combined discrepancy totals per variationId against GOOD received only
      if (discrepancies && discrepancies.length > 0) {
        const discrepancyTotalByVariation = new Map<number, number>()
        for (const d of discrepancies) {
          for (const di of d.items) {
            const curr = discrepancyTotalByVariation.get(di.variationId) ?? 0
            discrepancyTotalByVariation.set(
              di.variationId,
              curr + (di.semiDamaged ?? 0) + (di.damaged ?? 0)
            )
          }
        }

        for (const [varId, discTotal] of discrepancyTotalByVariation) {
          const goodReceived = goodReceivedByVariation.get(varId) ?? 0
          if (discTotal > goodReceived) {
            throw new Exception(
              `Discrepancy quantities (${discTotal}) exceed good received quantity (${goodReceived}) for variation ID ${varId}.`,
              { status: 400 }
            )
          }
        }
      }

      // Create discrepancy reports (if any) with PENDING_RECEIPT status
      if (discrepancies && discrepancies.length > 0) {
        for (const d of discrepancies) {
          const validItems = d.items.filter(
            (dItem) => (dItem.semiDamaged ?? 0) + (dItem.damaged ?? 0) > 0
          )
          if (validItems.length === 0) {
            continue
          }

          const report = await DiscrepancyReport.create(
            {
              inventoryOrderId: order.id,
              pallet: d.pallet ?? null,
              reason: d.reason,
              warehouseId: order.warehouseId,
              description:
                d.description || `Drafted discrepancy report for ${order.name || order.id}.`,
              status: DiscrepancyReportStatus.PENDING_RECEIPT,
              createdBy: userId,
              warehouseSupervisor: d.warehouseSupervisorId || (staff && staff[0]) || userId,
            },
            { client: trx }
          )

          for (const dItem of validItems) {
            await DiscrepancyReportItem.create(
              {
                discrepancyReportId: report.id,
                variationId: dItem.variationId,
                status: 1,
                semiDamaged: dItem.semiDamaged ?? 0,
                damaged: dItem.damaged ?? 0,
                sourceSupply: dItem.sourceSupply || 'good',
              },
              { client: trx }
            )
          }

          if (d.attachmentIds && d.attachmentIds.length > 0) {
            if (d.attachmentIds.length > 8) {
              throw new Error('Maximum of 8 attachments allowed')
            }
            for (const fileId of d.attachmentIds) {
              const file = await File.findOrFail(fileId)
              file.useTransaction(trx).merge({
                resourceId: report.id,
                resourceType: FileResourceType.DISCREPANCY_REPORT,
              })
              await file.save()
            }
          }
        }
      }

      // Normalize items to compute correct status (separating discrepancy quantities)
      const normalizedItemsForStatus = items.map((item) => {
        let itemVarId: number
        if (item.receivingType === ReceivingType.EXPECTED) {
          itemVarId = expectedItemsById.get(item.itemId)?.variationId || 0
        } else {
          itemVarId = item.variationId
        }

        let damaged = 0
        let semiDamaged = 0
        if (discrepancies) {
          for (const d of discrepancies) {
            for (const di of d.items) {
              if (di.variationId === itemVarId) {
                damaged += di.damaged || 0
                if (di.sourceSupply === 'good') {
                  semiDamaged += di.semiDamaged || 0
                }
              }
            }
          }
        }

        const totalReceived = item.receivedGood || 0
        const calcGood = Math.max(0, totalReceived - (damaged + semiDamaged))

        return {
          ...item,
          receivedGood: calcGood,
          receivedDamaged: damaged || null,
          receivedSemiDamaged: semiDamaged || null,
        } as ConfirmInventoryOrderItem
      })

      const receivingStatus = this.calculateReceivingStatus(order, normalizedItemsForStatus)
      logger.info('Inventory order confirm calculated receiving status', {
        inventoryOrderId,
        receivingStatus,
      })

      order.useTransaction(trx).receivingStatus = receivingStatus
      order.useTransaction(trx).status = InventoryOrderStatus.RECEIVED
      if (receivedAt) {
        order.useTransaction(trx).receivedAt =
          receivedAt instanceof Date
            ? DateTime.fromJSDate(receivedAt)
            : DateTime.fromISO(receivedAt)
      } else {
        order.useTransaction(trx).receivedAt = DateTime.now()
      }
      await order.save()

      if (attachmentIds && attachmentIds.length > 0) {
        await this.filesService.associateFiles(attachmentIds, order.id, userId)
      }

      if (ownsTransaction) {
        logger.info('Inventory order confirm committing owned transaction', { inventoryOrderId })
        await trx.commit()
        logger.info('Inventory order confirm transaction committed', {
          inventoryOrderId,
          durationMs: Date.now() - startedAt,
        })
      }

      if (actor) {
        await this.audit.log(actor, {
          event: 'inventory_order.confirmed',
          auditableType: 'InventoryOrder',
          auditableId: order.id,
          oldValues,
          newValues: order.toJSON(),
          ctx,
        })
      }
    } catch (error) {
      logger.error('Inventory order confirm failed', {
        inventoryOrderId,
        userId,
        itemCount: items.length,
        transactionType,
        referenceType,
        referenceId,
        ownsTransaction,
        error,
      })

      if (ownsTransaction) {
        logger.info('Inventory order confirm rolling back owned transaction', {
          inventoryOrderId,
        })
        await trx.rollback()
        logger.info('Inventory order confirm transaction rolled back', {
          inventoryOrderId,
          durationMs: Date.now() - startedAt,
        })
      }
      throw error
    }

    logger.info('Inventory order confirm completed', {
      inventoryOrderId,
      durationMs: Date.now() - startedAt,
    })
  }

  async getInventoryOrder(inventoryOrderId: string) {
    logger.info(`[getInventoryOrder] Starting fetch for ID: ${inventoryOrderId}`)
    try {
      const order = await InventoryOrder.find(inventoryOrderId)
      if (!order) {
        logger.warn(`[getInventoryOrder] Order not found: ${inventoryOrderId}`)
        return null
      }

      logger.info(`[getInventoryOrder] Base order found, loading items and warehouse...`)
      await order.load('warehouse')
      await order.load('items', (itemsQuery) => {
        itemsQuery.preload('variation', (vQuery) => {
          vQuery.preload('product', (pQuery) => {
            pQuery.preload('category')
          })
        })
      })

      logger.info(`[getInventoryOrder] Items loaded, loading purchaseOrder...`)
      await order.load('purchaseOrder', (poQuery) => {
        poQuery.preload('supplier')
      })

      logger.info(`[getInventoryOrder] purchaseOrder loaded, loading transferOrder...`)
      await order.load('transferOrder', (toQuery) => {
        toQuery.preload('fromWarehouse')
      })

      logger.info(`[getInventoryOrder] transferOrder loaded, loading staff...`)
      await order.load('staff')
      await order.load('attachments')

      logger.info(`[getInventoryOrder] loading discrepancyReports...`)
      await order.load('discrepancyReports', (drQuery) => {
        drQuery.preload('items', (driQuery) => {
          driQuery.preload('variation', (vQuery) => {
            vQuery.preload('product')
          })
        })
        drQuery.preload('attachments')
        drQuery.preload('supervisor')
      })

      logger.info(`[getInventoryOrder] All relations loaded for order ID: ${inventoryOrderId}`)

      if (order.attachments) {
        await Promise.all(
          order.attachments.map(async (att) => {
            att.url = await this.filesService.getUrl(att)
          })
        )
      }
      if (order.discrepancyReports) {
        await Promise.all(
          order.discrepancyReports.map(async (dr) => {
            if (dr.attachments) {
              await Promise.all(
                dr.attachments.map(async (att) => {
                  att.url = await this.filesService.getUrl(att)
                })
              )
            }
          })
        )
      }

      return order
    } catch (error) {
      logger.error(`[getInventoryOrder] Fatal error for ID ${inventoryOrderId}:`, error)
      throw error
    }
  }

  async deleteInventoryOrder(inventoryOrderId: string, actor?: User, ctx?: HttpContext) {
    logger.info(`Deleting inventory order with ID: ${inventoryOrderId}`)
    const order = await InventoryOrder.findOrFail(inventoryOrderId)

    if (order.status === InventoryOrderStatus.COMPLETED) {
      throw new Error('Cannot delete a completed inventory order')
    }

    const trx = await db.transaction()

    try {
      if (order.type === InventoryOrderType.TRANSFER) {
        const transferOrder = await order
          .related('transferOrder')
          .query()
          .select('id', 'fromWarehouseId')
          .firstOrFail()

        await order.load('items')

        logger.info('Unreserving stock from origin warehouse before cancellation')
        for (const item of order.items) {
          const unreserved = await this.stocks.unreserveStock(
            transferOrder.fromWarehouseId,
            item.variationId,
            item.expectedAmount,
            trx,
            { allowPartial: true }
          )

          logger.info('Transfer cancellation unreserve result', {
            inventoryOrderId,
            fromWarehouseId: transferOrder.fromWarehouseId,
            variationId: item.variationId,
            supply: item.supply,
            requestedUnreserve: item.expectedAmount,
            actualUnreserved: unreserved,
          })
        }
      }

      await order.useTransaction(trx).delete()
      await trx.commit()
      logger.info(`Inventory order with ID ${inventoryOrderId} deleted successfully`)

      if (actor) {
        await this.audit.log(actor, {
          event: 'inventory_order.deleted',
          auditableType: 'InventoryOrder',
          auditableId: inventoryOrderId,
          oldValues: order.toJSON(),
          ctx,
        })
      }
    } catch (error) {
      await trx.rollback()
      logger.error(`Error deleting inventory order with ID ${inventoryOrderId}:`, error)
      throw error
    }
  }

  /**
   * Evaluates the outcome of a receiving process.
   *
   * For **Purchase Orders**, any damaged or semi-damaged receipt is unexpected
   * because suppliers are expected to ship only good stock.
   *
   * For **Transfer Orders**, damage is only "unexpected" if the received
   * damaged/semi-damaged quantities exceed what was originally shipped under
   * those supply types. This allows intentional transfers of damaged goods
   * without falsely flagging the receipt.
   */
  /**
   * Calculates the final ReceivingStatus by evaluating each expected line item
   * individually, preventing discrepancies from cancelling each other out via
   * global sums (e.g. a shortage on item A masking an overage on item B).
   *
   * Rules:
   *  - FULL:     Every expected item was received at exactly the right quantity
   *              with no unexpected damage and no unexpected items.
   *  - SHORTAGE: One or more expected items were received below their target
   *              quantity (and no other issue type exists).
   *  - OVERAGE:  One or more expected items exceeded their target quantity, OR
   *              unexpected items were received (and no other issue type exists).
   *  - DAMAGED:  Unexpected damage was received on one or more items (and no
   *              other issue type exists).
   *  - MULTIPLE_DISCREPANCIES: Any combination of 2 or more of the above issue types.
   */
  private calculateReceivingStatus(
    order: InstanceType<typeof InventoryOrder>,
    confirmItems: ConfirmInventoryOrderItem[]
  ): ReceivingStatus {
    const isPurchaseOrder = order.type === InventoryOrderType.PURCHASE

    // --- 1. Build a fast lookup from itemId → confirmed quantities ----------------
    // Only EXPECTED items have an itemId on the original order rows.
    const confirmedByItemId = new Map<
      number,
      Extract<ConfirmInventoryOrderItem, { receivingType: ReceivingType.EXPECTED }>
    >()
    const unexpectedConfirmed: Extract<
      ConfirmInventoryOrderItem,
      { receivingType: ReceivingType.UNEXPECTED }
    >[] = []

    for (const ci of confirmItems) {
      if (ci.receivingType === ReceivingType.EXPECTED) {
        confirmedByItemId.set(ci.itemId, ci)
      } else {
        unexpectedConfirmed.push(ci)
      }
    }

    // --- 2. Evaluate each original (expected) line item individually ---------------
    let hasShortage = false
    let hasOverage = false
    let hasDamage = false

    for (const originalItem of order.items || []) {
      const confirmed = confirmedByItemId.get(originalItem.id)

      const receivedGood = confirmed?.receivedGood ?? 0
      const receivedDamaged = confirmed?.receivedDamaged ?? 0
      const receivedSemiDamaged = confirmed?.receivedSemiDamaged ?? 0
      const itemTotalReceived = receivedGood + receivedDamaged + receivedSemiDamaged

      // Quantity check — per-item so shortages and overages on different items
      // do not mask each other.
      if (itemTotalReceived < originalItem.expectedAmount) {
        hasShortage = true
      } else if (itemTotalReceived > originalItem.expectedAmount) {
        hasOverage = true
      }

      // Damage check — whether "damaged" reception was expected for this item.
      let unexpectedItemDamage: number

      if (isPurchaseOrder) {
        // POs: suppliers should only ship good stock; any damage is unexpected.
        unexpectedItemDamage = receivedDamaged + receivedSemiDamaged
      } else {
        // Transfer Orders: the supply bucket on the original item tells us what
        // condition was intentionally shipped.  Damage is only unexpected when
        // it overflows that budget or arrives in the wrong bucket.
        switch (originalItem.supply) {
          case SupplyType.GOOD:
            unexpectedItemDamage = receivedDamaged + receivedSemiDamaged
            break
          case SupplyType.DAMAGED:
            unexpectedItemDamage =
              receivedSemiDamaged + Math.max(0, receivedDamaged - originalItem.expectedAmount)
            break
          case SupplyType.SEMI_DAMAGED:
            unexpectedItemDamage =
              receivedDamaged + Math.max(0, receivedSemiDamaged - originalItem.expectedAmount)
            break
          default:
            unexpectedItemDamage = 0
        }
      }

      if (unexpectedItemDamage > 0) {
        hasDamage = true
      }
    }

    // --- 3. Evaluate unexpected items (items not in the original order) ------------
    // Any quantity received for an unexpected item is by definition an overage.
    // Any damaged quantity in an unexpected item is also unexpected damage.
    for (const item of unexpectedConfirmed) {
      const itemTotal =
        (item.receivedGood ?? 0) + (item.receivedDamaged ?? 0) + (item.receivedSemiDamaged ?? 0)
      if (itemTotal > 0) {
        hasOverage = true
      }
      if ((item.receivedDamaged ?? 0) > 0 || (item.receivedSemiDamaged ?? 0) > 0) {
        hasDamage = true
      }
    }

    // --- 4. Derive the final status -----------------------------------------------
    const issueCount = [hasShortage, hasOverage, hasDamage].filter(Boolean).length

    let status: ReceivingStatus
    if (issueCount === 0) {
      status = ReceivingStatus.FULL
    } else if (issueCount >= 2) {
      status = ReceivingStatus.MULTIPLE_DISCREPANCIES
    } else if (hasShortage) {
      status = ReceivingStatus.SHORTAGE
    } else if (hasOverage) {
      status = ReceivingStatus.OVERAGE
    } else {
      status = ReceivingStatus.DAMAGED
    }

    logger.info('Inventory order receiving status evaluated', {
      inventoryOrderId: order.id,
      orderType: order.type,
      hasShortage,
      hasOverage,
      hasDamage,
      issueCount,
      status,
    })

    return status
  }

  async finalizeInventoryOrder(
    inventoryOrderId: string,
    userId: string,
    actor?: User,
    ctx?: HttpContext
  ) {
    const startedAt = Date.now()
    logger.info('Inventory order finalize requested', { inventoryOrderId, userId })

    const trx = await db.transaction()

    try {
      const order = await InventoryOrder.findOrFail(inventoryOrderId, { client: trx })
      const oldValues = order.toJSON()

      if (order.status !== InventoryOrderStatus.RECEIVED) {
        throw new Exception('Only received orders can be finalized.', { status: 400 })
      }

      if (order.type === InventoryOrderType.PURCHASE) {
        await order.load('purchaseOrder')
      } else if (order.type === InventoryOrderType.TRANSFER) {
        await order.load('transferOrder')
      } else if (order.type === InventoryOrderType.RETURN) {
        await order.load('refundRequest')
      }
      await order.load('items')

      const source: BatchSource =
        order.type === InventoryOrderType.PURCHASE
          ? { supplierId: null }
          : order.type === InventoryOrderType.TRANSFER
            ? { sourceWarehouseId: order.transferOrder.fromWarehouseId }
            : { supplierId: null }

      // Get linked PENDING_RECEIPT discrepancy reports
      const linkedDiscrepancies = await DiscrepancyReport.query({ client: trx })
        .where('inventory_order_id', order.id)
        .where('status', DiscrepancyReportStatus.PENDING_RECEIPT)
        .preload('items')

      // Calculate totals and apply stock updates
      const stockUpdates: Array<{
        variationId: number
        quantity: number
        supply: SupplyType
      }> = []

      // Track mapped items for return refund confirm
      const mappedExpectedItemsForReturn: Array<{
        itemId: number
        receivedGood: number
        receivedDamaged: number
        receivedSemiDamaged: number
      }> = []

      // Prep: Calculate received stock increases from the order
      for (const item of order.items) {
        const totalReceived = item.received || 0
        if (totalReceived > 0) {
          stockUpdates.push({
            variationId: item.variationId,
            quantity: totalReceived,
            supply: item.supply || SupplyType.GOOD,
          })
        }

        // Sum up discrepancy items for return refund calculation if needed
        let damagedQty = 0
        let semiDamagedQty = 0
        for (const dr of linkedDiscrepancies) {
          for (const di of dr.items) {
            if (di.variationId === item.variationId) {
              damagedQty += di.damaged || 0
              if (di.sourceSupply === 'good') {
                semiDamagedQty += di.semiDamaged || 0
              }
            }
          }
        }
        const goodQty = Math.max(0, totalReceived - (damagedQty + semiDamagedQty))

        mappedExpectedItemsForReturn.push({
          itemId: item.id,
          receivedGood: goodQty,
          receivedDamaged: damagedQty,
          receivedSemiDamaged: semiDamagedQty,
        })
      }

      // 1. Target warehouse stock increases (receive items into inventory first)
      const trxType =
        order.type === InventoryOrderType.PURCHASE
          ? StockMovementTransaction.PURCHASE
          : order.type === InventoryOrderType.TRANSFER
            ? StockMovementTransaction.TRANSFER
            : StockMovementTransaction.RETURN

      const refType =
        order.type === InventoryOrderType.PURCHASE
          ? StockMovementReference.PurchaseOrder
          : order.type === InventoryOrderType.TRANSFER
            ? StockMovementReference.TransferOrder
            : StockMovementReference.ReturnOrder

      const refId =
        order.type === InventoryOrderType.PURCHASE
          ? order.name ||
            (order.purchaseOrder
              ? `PO-${String(order.purchaseOrder.id).padStart(6, '0')}`
              : order.id)
          : order.type === InventoryOrderType.TRANSFER
            ? order.name ||
              (order.transferOrder
                ? `TO-${String(order.transferOrder.id).padStart(6, '0')}`
                : order.id)
            : order.name || (order.refundRequest ? `RET-${order.refundRequest.id}` : order.id)

      for (const update of stockUpdates) {
        logger.info('Inventory order finalize: target stock update', {
          inventoryOrderId,
          warehouseId: order.warehouseId,
          variationId: update.variationId,
          quantity: update.quantity,
          supply: update.supply,
        })
        await this.stocks.updateStock(
          order.warehouseId,
          update.variationId,
          update.quantity,
          update.supply,
          trxType,
          refType,
          refId,
          trx,
          source
        )
      }

      // 2. Origin warehouse stock decreases (if TRANSFER)
      if (order.type === InventoryOrderType.TRANSFER && order.transferOrder) {
        const fromWarehouseId = order.transferOrder.fromWarehouseId
        for (const item of order.items) {
          // Unreserve expected amount from origin
          await this.stocks.unreserveStock(
            fromWarehouseId,
            item.variationId,
            item.expectedAmount,
            trx
          )

          // Deduct total received amount from origin
          const totalReceived = item.received || 0
          if (totalReceived > 0) {
            await this.stocks.updateStock(
              fromWarehouseId,
              item.variationId,
              -totalReceived,
              item.supply,
              StockMovementTransaction.TRANSFER,
              StockMovementReference.TransferOrder,
              order.name || `TO-${String(order.transferOrder.id).padStart(6, '0')}`,
              trx
            )
          }
        }
      }

      // 3. Process return order refund requests
      if (order.type === InventoryOrderType.RETURN) {
        await this.refundRequests.confirmRefundReturn(
          order.id,
          mappedExpectedItemsForReturn,
          userId,
          order.warehouseId!,
          trx
        )
      }

      // 4. Approve all linked PENDING_RECEIPT discrepancy reports (moves damaged/semi-damaged stock out of received good stock)
      for (const report of linkedDiscrepancies) {
        // Temp change status so approveDiscrepancyReport allows it
        report.useTransaction(trx).status = DiscrepancyReportStatus.PENDING
        await report.save()

        await this.discrepancyReports.approveDiscrepancyReport(
          report.id,
          userId,
          `Approved inventory order confirmation for ${order.name || order.id}.`,
          actor,
          ctx,
          trx
        )
      }

      // 5. Trigger FIFO allocations for received good stock
      if (order.warehouseId) {
        const goodVariationIds = new Set(
          stockUpdates
            .filter((u) => u.supply === SupplyType.GOOD && u.quantity > 0)
            .map((u) => u.variationId)
        )
        for (const variationId of goodVariationIds) {
          await this.fulfillment.processAllocations(order.warehouseId, variationId, trx)
        }
      }

      // Update parent order details
      order.useTransaction(trx).verifiedBy = userId
      order.useTransaction(trx).completedAt = DateTime.now()
      order.useTransaction(trx).status = InventoryOrderStatus.COMPLETED
      await order.save()

      await trx.commit()
      logger.info('Inventory order finalized successfully', {
        inventoryOrderId,
        durationMs: Date.now() - startedAt,
      })

      if (actor) {
        await this.audit.log(actor, {
          event: 'inventory_order.finalized',
          auditableType: 'InventoryOrder',
          auditableId: order.id,
          oldValues,
          newValues: order.toJSON(),
          ctx,
        })
      }

      return order
    } catch (error) {
      await trx.rollback()
      logger.error('Inventory order finalize failed', { inventoryOrderId, error })
      throw error
    }
  }
}
