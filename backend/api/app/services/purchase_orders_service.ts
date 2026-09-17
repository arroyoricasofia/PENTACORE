import { inject } from '@adonisjs/core'
import { Exception } from '@adonisjs/core/exceptions'
import StocksService from '#services/stocks_service'
import {
  ConfirmPurchaseOrderRequest,
  PurchaseOrderCreateRequest,
  UpdatePurchaseOrderRequest,
  UpdatePurchaseOrderItemsRequest,
} from '@pentacore/validators'
import db from '@adonisjs/lucid/services/db'
import BudgetingService from '#services/budgeting_service'
import InventoryOrdersService from '#services/inventory_orders_service'
import {
  InventoryOrderStatus,
  InventoryOrderType,
  PurchaseOrderType,
  PurchaseRequisitionStatus,
  StockMovementTransaction,
  StockMovementReference,
} from '@pentacore/models'
import PurchaseOrder from '#models/purchase_order'
import PurchaseRequisition from '#models/purchase_requisition'
import Supplier from '#models/supplier'
import SupplierStock from '#models/supplier_stock'
import logger from '@adonisjs/core/services/logger'
import InventoryOrder from '#models/inventory_order'
import File from '#models/file'
import AuditService from '#services/audit_service'
import SupplierStockService from '#services/supplier_stock_service'
import type User from '#models/user'
import type { HttpContext } from '@adonisjs/core/http'

@inject()
export default class PurchaseOrdersService {
  constructor(
    protected stocks: StocksService,
    protected budgeting: BudgetingService,
    protected inventoryOrders: InventoryOrdersService,
    protected audit: AuditService,
    protected supplierStockService: SupplierStockService
  ) {}

  async createPurchaseOrder(
    request: PurchaseOrderCreateRequest,
    userId: string,
    actor?: User,
    ctx?: HttpContext
  ) {
    const startedAt = Date.now()
    logger.info('Purchase order create requested', {
      userId,
      warehouseId: request.warehouseId,
      expectedDeliveryDate: request.expectedDeliveryDate,
      itemCount: request.items.length,
      hasName: Boolean(request.name),
      hasNote: Boolean(request.note),
    })

    const requisition = await PurchaseRequisition.findOrFail(request.purchaseRequisitionId)
    if (requisition.status !== PurchaseRequisitionStatus.PENDING) {
      throw new Exception('This purchase requisition has already been processed or cancelled.', {
        status: 400,
      })
    }

    const trx = await db.transaction()
    logger.info('Purchase order create transaction opened', { userId })

    try {
      logger.info('Creating linked inventory order for purchase order', {
        userId,
        warehouseId: request.warehouseId,
        itemCount: request.items.length,
        orderType: InventoryOrderType.PURCHASE,
      })

      const order = await this.inventoryOrders.createInventoryOrder(
        userId,
        InventoryOrderType.PURCHASE,
        request.expectedDeliveryDate,
        request.items,
        request.name,
        request.note,
        request.warehouseId,
        trx
      )

      order.expectedPallets = request.expectedPallets ?? requisition.pallets
      order.expectedContainers = request.expectedContainers ?? null
      await order.useTransaction(trx).save()

      // Link uploaded attachment to this inventory order if fileId was provided
      if (request.attachmentFileId) {
        await File.query({ client: trx })
          .where('id', request.attachmentFileId)
          .update({ resourceId: order.id })
        logger.info('Attachment linked to inventory order', {
          fileId: request.attachmentFileId,
          inventoryOrderId: order.id,
        })
      }

      logger.info('Linked inventory order created for purchase order', {
        inventoryOrderId: order.id,
        userId,
      })

      const purchaseOrder = await PurchaseOrder.create(
        {
          inventoryOrderId: order.id,
          purchaseRequisitionId: request.purchaseRequisitionId,
          supplierId: requisition.supplierId,
          pallets: requisition.pallets,
          type: requisition.type,
        },
        { client: trx }
      )

      // Persist any confirmed line prices and recompute requisition total amount
      await requisition.load('items')
      let updatedTotalAmount = 0
      for (const reqItem of requisition.items) {
        const confirmedItem = request.items.find((i) => i.variationId === reqItem.variationId)
        if (confirmedItem) {
          if (confirmedItem.price !== undefined && Number(confirmedItem.price) > 0) {
            reqItem.price = Number(confirmedItem.price).toString()
            reqItem.useTransaction(trx)
            await reqItem.save()

            if (requisition.supplierId) {
              await this.supplierStockService.upsertSupplierStockFromPo(
                reqItem.variationId,
                requisition.supplierId,
                Number(confirmedItem.price),
                userId,
                trx
              )
            }
          }
          const unitPrice = Number(reqItem.price) || 0
          const confirmedQty = Number(confirmedItem.amount) || 0
          updatedTotalAmount += confirmedQty * unitPrice
        } else {
          updatedTotalAmount += Number(reqItem.amount || 0) * (Number(reqItem.price) || 0)
        }
      }

      if (updatedTotalAmount > 0) {
        requisition.totalAmount = updatedTotalAmount.toString()
      }

      requisition.status = PurchaseRequisitionStatus.ORDERED
      requisition.useTransaction(trx)
      await requisition.save()

      logger.info('Source purchase requisition marked as ordered', {
        purchaseRequisitionId: request.purchaseRequisitionId,
        purchaseOrderId: purchaseOrder.id,
      })

      // If the supplier is a backorder supplier, deduct the confirmed order quantities from supplier stocks
      if (requisition.supplierId) {
        const supplier = await Supplier.find(requisition.supplierId, { client: trx })
        const isBackorder =
          supplier?.purchaseType === PurchaseOrderType.BACKORDER ||
          requisition.type === PurchaseOrderType.BACKORDER

        if (isBackorder) {
          for (const item of request.items) {
            const supplierStock = await SupplierStock.query({ client: trx })
              .where('variation_id', item.variationId)
              .where('supplier_id', requisition.supplierId)
              .first()

            if (
              supplierStock &&
              supplierStock.quantityPromised !== null &&
              supplierStock.quantityPromised !== undefined
            ) {
              const previousQty = Number(supplierStock.quantityPromised) || 0
              const remaining = Math.max(0, previousQty - Number(item.amount || 0))

              supplierStock.quantityPromised = remaining
              supplierStock.updatedByUserId = userId
              supplierStock.useTransaction(trx)
              await supplierStock.save()

              logger.info('Deducted supplier stock for backorder supplier', {
                supplierId: requisition.supplierId,
                variationId: item.variationId,
                previousQuantityPromised: previousQty,
                deductedAmount: item.amount,
                remainingQuantityPromised: remaining,
              })
            }
          }
        }
      }

      logger.info('Purchase order record persisted', {
        purchaseOrderId: purchaseOrder.id,
        inventoryOrderId: order.id,
      })

      await trx.commit()
      logger.info('Purchase order create transaction committed', {
        purchaseOrderId: purchaseOrder.id,
        inventoryOrderId: order.id,
        durationMs: Date.now() - startedAt,
      })

      if (actor) {
        await this.audit.log(actor, {
          event: 'purchase_order.created',
          auditableType: 'PurchaseOrder',
          auditableId: purchaseOrder.id.toString(),
          newValues: purchaseOrder.toJSON(),
          ctx,
        })
      }

      return purchaseOrder
    } catch (error) {
      logger.error('Purchase order create failed, rolling back transaction', {
        userId,
        warehouseId: request.warehouseId,
        itemCount: request.items.length,
        error,
      })
      await trx.rollback()
      logger.info('Purchase order create transaction rolled back', {
        userId,
        durationMs: Date.now() - startedAt,
      })
      throw error
    }
  }

  async updatePurchaseOrder(
    inventoryOrderId: string,
    request: UpdatePurchaseOrderRequest,
    actor?: User,
    ctx?: HttpContext
  ) {
    const startedAt = Date.now()
    logger.info('Purchase order update requested', {
      inventoryOrderId,
      newName: request.name,
      newExpectedDeliveryDate: request.expectedDeliveryDate,
    })

    const inventoryOrder = await InventoryOrder.findOrFail(inventoryOrderId)
    const oldValues = inventoryOrder.toJSON()

    if (inventoryOrder.status !== InventoryOrderStatus.PENDING) {
      throw new Exception('Only pending purchase orders can be updated.', { status: 400 })
    }

    inventoryOrder.name = request.name
    inventoryOrder.expectedDeliveryDate = request.expectedDeliveryDate
    if (request.note !== undefined) {
      inventoryOrder.note = request.note
    }
    await inventoryOrder.save()

    logger.info('Purchase order updated successfully', {
      inventoryOrderId,
      durationMs: Date.now() - startedAt,
    })

    if (actor) {
      await this.audit.log(actor, {
        event: 'purchase_order.updated',
        auditableType: 'InventoryOrder',
        auditableId: inventoryOrder.id,
        oldValues,
        newValues: inventoryOrder.toJSON(),
        ctx,
      })
    }

    return inventoryOrder
  }

  async updatePurchaseOrderItems(
    inventoryOrderId: string,
    request: UpdatePurchaseOrderItemsRequest,
    actor?: User,
    ctx?: HttpContext
  ) {
    const startedAt = Date.now()
    logger.info('Purchase order items update requested', {
      inventoryOrderId,
      newItemCount: request.items.length,
    })

    const uniquePairs = new Set<string>()
    for (const item of request.items) {
      const pair = `${item.variationId}-${item.supply}`
      if (uniquePairs.has(pair)) {
        throw new Exception(
          `Duplicate items detected: multiple entries for identical product and supply types are not allowed.`,
          { status: 400 }
        )
      }
      uniquePairs.add(pair)
    }

    const trx = await db.transaction()

    const inventoryOrder = await InventoryOrder.findOrFail(inventoryOrderId, { client: trx })
    const oldValues = inventoryOrder.toJSON()

    if (inventoryOrder.status !== InventoryOrderStatus.PENDING) {
      throw new Exception('Only pending purchase orders can have their items updated.', {
        status: 400,
      })
    }

    try {
      await inventoryOrder.useTransaction(trx).related('items').query().delete()

      for (const item of request.items) {
        await inventoryOrder.related('items').create(
          {
            variationId: item.variationId,
            supply: item.supply,
            expectedAmount: item.amount,
          },
          { client: trx }
        )
      }

      await trx.commit()
      logger.info('Purchase order items updated successfully', {
        inventoryOrderId,
        durationMs: Date.now() - startedAt,
      })

      if (actor) {
        await this.audit.log(actor, {
          event: 'purchase_order.items_updated',
          auditableType: 'InventoryOrder',
          auditableId: inventoryOrder.id,
          oldValues,
          newValues: inventoryOrder.toJSON(),
          ctx,
        })
      }

      return inventoryOrder
    } catch (error) {
      logger.error('Purchase order items update failed, rolling back', {
        inventoryOrderId,
        error,
      })
      await trx.rollback()
      throw error
    }
  }

  async confirmPurchaseOrder(
    orderId: string,
    request: ConfirmPurchaseOrderRequest,
    userId: string,
    actor?: User,
    ctx?: HttpContext
  ) {
    const startedAt = Date.now()
    logger.info('Purchase order confirm requested', {
      orderId,
      userId,
      itemCount: request.items.length,
      hasStaff: Boolean(request.staff?.length),
      hasNote: Boolean(request.note),
    })

    const trx = await db.transaction()
    logger.info('Purchase order confirm transaction opened', { orderId, userId })

    const inventoryOrder = await InventoryOrder.findOrFail(orderId)
    const oldValues = inventoryOrder.toJSON()
    const purchaseOrder = await inventoryOrder
      .related('purchaseOrder')
      .query()
      .select('id')
      .firstOrFail()

    logger.info('Purchase order confirm loaded related records', {
      orderId,
      purchaseOrderId: purchaseOrder.id,
    })

    try {
      await this.inventoryOrders.confirmInventoryOrder(
        orderId,
        userId,
        request.items,
        StockMovementTransaction.PURCHASE,
        StockMovementReference.PurchaseOrder,
        purchaseOrder.id.toString(),
        request.staff,
        request.note,
        request.receivedPallets,
        undefined,
        trx,
        undefined,
        undefined,
        request.discrepancies,
        request.attachmentIds,
        request.receivedAt
      )

      logger.info('Purchase order confirm inventory sync completed', {
        orderId,
        purchaseOrderId: purchaseOrder.id,
      })

      await trx.commit()
      logger.info('Purchase order confirm transaction committed', {
        orderId,
        purchaseOrderId: purchaseOrder.id,
        durationMs: Date.now() - startedAt,
      })

      if (actor) {
        await this.audit.log(actor, {
          event: 'purchase_order.confirmed',
          auditableType: 'PurchaseOrder',
          auditableId: purchaseOrder.id.toString(),
          oldValues,
          newValues: purchaseOrder.toJSON(),
          ctx,
        })
      }

      return true
    } catch (error) {
      logger.error('Purchase order confirm failed, rolling back transaction', {
        orderId,
        purchaseOrderId: purchaseOrder.id,
        userId,
        error,
      })
      await trx.rollback()
      logger.info('Purchase order confirm transaction rolled back', {
        orderId,
        durationMs: Date.now() - startedAt,
      })
      throw error
    }
  }
}
