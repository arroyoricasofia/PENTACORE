import { inject } from '@adonisjs/core'
import StocksService from '#services/stocks_service'
import { ConfirmPurchaseOrderRequest, PurchaseOrderCreateRequest } from '@pentacore/validators'
import db from '@adonisjs/lucid/services/db'
import BudgetingService from '#services/budgeting_service'
import InventoryOrdersService from '#services/inventory_orders_service'
import { InventoryOrderType } from '@pentacore/models/enums/inventory_order_type.js'
import PurchaseOrder from '#models/purchase_order'
import logger from '@adonisjs/core/services/logger'
import InventoryOrder from '#models/inventory_order'
import { StockMovementTransaction } from '@pentacore/models/enums/stock_movement_transaction.js'
import { StockMovementReference } from '@pentacore/models/enums/stock_movement_reference.js'

@inject()
export default class PurchaseOrdersService {
  constructor(
    protected stocks: StocksService,
    protected budgeting: BudgetingService,
    protected inventoryOrders: InventoryOrdersService
  ) {}

  async createPurchaseOrder(request: PurchaseOrderCreateRequest, userId: string) {
    logger.info(`Creating new PurchaseOrder`, request)
    const trx = await db.transaction()

    try {
      const budgeting = await this.budgeting.createBudgetingAudit(request.budgetingRequest, trx)

      const order = await this.inventoryOrders.createInventoryOrder(
        userId,
        InventoryOrderType.PURCHASE,
        request.expectedDeliveryDate,
        request.items,
        request.note,
        request.warehouseId,
        trx
      )

      const purchaseOrder = await PurchaseOrder.create(
        {
          inventoryOrderId: order.id,
          supplierId: request.supplierId,
          budgetingId: budgeting.id,
        },
        { client: trx }
      )

      await trx.commit()
      logger.info(`PurchaseOrder created successfully`, purchaseOrder)
      return purchaseOrder
    } catch (error) {
      await trx.rollback()
      throw error
    }
  }

  async confirmPurchaseOrder(request: ConfirmPurchaseOrderRequest, userId: string) {
    logger.info('Confirming purchase order', request)
    const trx = await db.transaction()
    const inventoryOrder = await InventoryOrder.findOrFail(request.inventoryOrderId)
    const purchaseOrder = await inventoryOrder
      .related('purchaseOrder')
      .query()
      .select('id')
      .firstOrFail()

    try {
      await this.inventoryOrders.confirmInventoryOrder(
        request.inventoryOrderId,
        userId,
        request.items,
        StockMovementTransaction.PURCHASE,
        StockMovementReference.PurchaseOrder,
        purchaseOrder.id.toString(),
        request.staff,
        request.note,
        trx
      )
      await trx.commit()
      logger.info('Purchase order confirmed successfully')
      return true
    } catch (error) {
      logger.error('Error confirming purchase order:', error)
      await trx.rollback()
      throw error
    }
  }

  async updateSupplier(inventoryOrderId: string, supplierId: string) {
    logger.info(`Updating supplier for inventory order ${inventoryOrderId} to ${supplierId}`)
    const inventoryOrder = await InventoryOrder.findOrFail(inventoryOrderId)
    const purchaseOrder = await inventoryOrder
      .related('purchaseOrder')
      .query()
      .select('id', 'supplierid')
      .firstOrFail()

    purchaseOrder.supplierId = supplierId
    await purchaseOrder.save()

    logger.info(`Supplier updated successfully for inventory order ${inventoryOrderId}`)
    return purchaseOrder
  }
}
