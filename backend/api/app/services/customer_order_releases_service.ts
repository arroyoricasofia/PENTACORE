import {
  type CreateCustomerOrderReleaseRequest,
  type CustomerOrderReleaseIndex,
} from '@pentacore/validators'
import logger from '@adonisjs/core/services/logger'
import CustomerOrder from '#models/customer_order'
import InventoryOrder from '#models/inventory_order'
import {
  CustomerOrderStatus,
  WarehouseReleaseQueueStatus,
  SupplyType,
  StockMovementTransaction,
  StockMovementReference,
  type WarehouseReleaseQueueDto,
  UserType,
  PermissionAction,
  WarehouseScope,
  DeliveryStatus,
  InventoryOrderStatus,
  InventoryOrderType,
  CustomerOrderReleaseStatus,
} from '@pentacore/models'
import WarehouseReleaseQueue from '#models/warehouse_release_queue'
import ReleaseForm from '#models/release_form'
import Delivery from '#models/delivery'
import StocksService from '#services/stocks_service'
import ReleaseItem from '#models/release_item'
import OrderStatusHistory from '#models/order_status_history'
import db from '@adonisjs/lucid/services/db'
import { inject } from '@adonisjs/core'
import { Exception } from '@adonisjs/core/exceptions'
import { DateTime } from 'luxon'
import { NotificationsService } from '#services/notifications_service'
import AuditService from '#services/audit_service'
import User from '#models/user'
import type { HttpContext } from '@adonisjs/core/http'
import { FilesService } from '#services/files_service'
import WarehousesService from './warehouses_service.ts'
import { AuthService } from './auth_service.ts'
import { ReleasingPdfService } from '#services/releasing_pdf_service'
import { WarehouseReleaseQueueService } from '#services/warehouse_release_queue_service'
import { ReleasingDeliveriesService } from '#services/releasing_deliveries_service'

@inject()
export class CustomerOrderReleasesService {
  constructor(
    protected notifications: NotificationsService,
    protected audit: AuditService,
    protected stocks: StocksService,
    protected filesService: FilesService,
    protected warehouses: WarehousesService,
    protected pdfService: ReleasingPdfService,
    protected queueService: WarehouseReleaseQueueService,
    protected deliveriesService: ReleasingDeliveriesService
  ) {}

  async index(request: CustomerOrderReleaseIndex) {
    logger.info('Requesting to CustomerOrderReleasesService', request)

    const query = CustomerOrder.query()
      .preload('customer')
      .preload('statusHistory', (q) => q.orderBy('created_at', 'desc').limit(5))
      .preload('warehouse')
      .preload('items')
      .preload('releaseForms')

    if (request.warehouseId) {
      query.where('warehouse_id', request.warehouseId)

      // EXCLUDE currently queued items from the main paginated list
      // because they are already shown in the special SSE sections at the top.
      query.whereNotExists((subquery) => {
        subquery
          .from('warehouse_release_queues as wrq')
          .whereRaw('wrq.customer_order_tracking_id = customer_orders.tracking_id_number')
          .where('wrq.warehouse_id', request.warehouseId!)
          .whereNull('wrq.completed_at')
          .whereIn('wrq.status', [
            WarehouseReleaseQueueStatus.WAITING,
            WarehouseReleaseQueueStatus.PROCESSING,
          ])
      })

      // For the remaining list, prioritize "in transit" then actionable statuses first
      query.orderByRaw(`
        CASE
          WHEN customer_orders.latest_status = 'in transit' THEN 1
          WHEN customer_orders.latest_status IN ('for pickup', 'for delivery') THEN 2
          ELSE 3
        END ASC
      `)
    } else {
      // If no warehouse selected, prioritize items in ANY queue,
      // then in transit, then actionable statuses, then the rest.
      query.orderByRaw(`
        CASE
          WHEN EXISTS (
            SELECT 1 FROM warehouse_release_queues wrq
            WHERE wrq.customer_order_tracking_id = customer_orders.tracking_id_number
              AND wrq.completed_at IS NULL
              AND wrq.status = 'processing'
          ) THEN 1
          WHEN EXISTS (
            SELECT 1 FROM warehouse_release_queues wrq
            WHERE wrq.customer_order_tracking_id = customer_orders.tracking_id_number
              AND wrq.completed_at IS NULL
              AND wrq.status = 'waiting'
          ) THEN 2
          WHEN customer_orders.latest_status = 'in transit' THEN 3
          WHEN customer_orders.latest_status IN ('for pickup', 'for delivery') THEN 4
          ELSE 5
        END ASC
      `)
    }

    query
      .orderBy('created_at', 'desc')
      .whereNotIn('latest_status', [
        CustomerOrderStatus.PENDING,
        CustomerOrderStatus.PENDING_PAYMENT,
        CustomerOrderStatus.AWAITING_STOCK,
      ])
      .where((builder) => {
        builder
          .whereNotIn('latest_status', [
            CustomerOrderStatus.CANCEL_REQUESTED,
            CustomerOrderStatus.CANCELLED,
            CustomerOrderStatus.FOR_RETURN,
            CustomerOrderStatus.RETURNED,
            CustomerOrderStatus.PARTIALLY_RETURNED,
          ])
          .orWhereHas('releaseForms', () => {})
      })

    if (request.query) {
      const q = request.query
      query.where((builder) => {
        builder
          .whereRaw('customer_orders.tracking_id_number::text ILIKE ?', [`%${q}%`])
          .orWhereHas('customer', (customerQuery) => {
            customerQuery
              .whereILike('first_name', `%${q}%`)
              .orWhereILike('last_name', `%${q}%`)
              .orWhereRaw(`(first_name || ' ' || last_name) ILIKE ?`, [`%${q}%`])
          })
          .orWhereILike('customer_email', `%${q}%`)
          .orWhereILike('customer_phone', `%${q}%`)
          .orWhereHas('releaseForms', (releaseQuery) => {
            releaseQuery.whereRaw('release_number::text ILIKE ?', [`%${q}%`])
          })
      })
    }

    if (request.range?.fromDate) {
      query.where('created_at', '>=', request.range.fromDate)
    }

    if (request.range?.toDate) {
      query.where('created_at', '<=', request.range.toDate)
    }

    if (request.queueStatus) {
      query.whereHas('queue', (queueQuery) => {
        queueQuery.where('status', request.queueStatus!)
        if (request.warehouseId) {
          queueQuery.where('warehouse_id', request.warehouseId)
        }
      })
    }

    if (request.status && request.status.length > 0) {
      query.whereIn('latest_status', request.status)
    }

    logger.info('Successfully fetched customer orders for releases, applying pagination')
    const paginated = await query.paginate(request.page, request.pageSize)
    const result = paginated.toJSON()

    // If not filtering specifically by queue status, also fetch matching Transfer Orders
    if (!request.queueStatus) {
      const invOrdersQuery = InventoryOrder.query()
        .where('type', InventoryOrderType.TRANSFER)
        .preload('warehouse', (whQuery) => whQuery.preload('address'))
        .preload('transferOrder', (toQuery) =>
          toQuery.preload('fromWarehouse', (fwhQuery) => fwhQuery.preload('address'))
        )
        .preload('items')
        .preload('releaseForms')

      if (request.warehouseId) {
        invOrdersQuery.whereHas('transferOrder', (toQuery) => {
          toQuery.where('from_warehouse_id', request.warehouseId!)
        })
      }

      if (request.query) {
        const q = request.query
        invOrdersQuery.where((builder) => {
          builder
            .whereILike('name', `%${q}%`)
            .orWhereHas('warehouse', (whQuery) => {
              whQuery.whereILike('name', `%${q}%`)
            })
            .orWhereHas('releaseForms', (rfQuery) => {
              rfQuery.whereRaw('release_number::text ILIKE ?', [`%${q}%`])
            })
        })
      }

      if (request.range?.fromDate) {
        invOrdersQuery.where('created_at', '>=', request.range.fromDate)
      }
      if (request.range?.toDate) {
        invOrdersQuery.where('created_at', '<=', request.range.toDate)
      }

      let includeTransfers = true
      if (request.status && request.status.length > 0) {
        const mappedInvStatuses: InventoryOrderStatus[] = []
        if (
          request.status.includes(CustomerOrderStatus.FOR_DELIVERY) ||
          request.status.includes(CustomerOrderStatus.FOR_PICKUP) ||
          request.status.includes(CustomerOrderStatus.PARTIALLY_READY_FOR_DELIVERY) ||
          request.status.includes(CustomerOrderStatus.PARTIALLY_READY_FOR_PICKUP)
        ) {
          mappedInvStatuses.push(InventoryOrderStatus.PENDING)
        }
        if (request.status.includes(CustomerOrderStatus.IN_TRANSIT)) {
          mappedInvStatuses.push(InventoryOrderStatus.SHIPPED)
        }
        if (
          request.status.includes(CustomerOrderStatus.COMPLETED) ||
          request.status.includes(CustomerOrderStatus.DELIVERED)
        ) {
          mappedInvStatuses.push(InventoryOrderStatus.RECEIVED, InventoryOrderStatus.COMPLETED)
        }
        if (mappedInvStatuses.length > 0) {
          invOrdersQuery.whereIn('status', mappedInvStatuses)
        } else {
          includeTransfers = false
        }
      } else {
        invOrdersQuery.whereIn('status', [
          InventoryOrderStatus.PENDING,
          InventoryOrderStatus.SHIPPED,
          InventoryOrderStatus.RECEIVED,
          InventoryOrderStatus.COMPLETED,
        ])
      }

      if (includeTransfers) {
        invOrdersQuery.orderBy('created_at', 'desc')
        const transferOrders = await invOrdersQuery

        const serializedTransferOrders = transferOrders.map((to) => {
          const mappedStatus =
            to.status === InventoryOrderStatus.PENDING
              ? 'for delivery'
              : to.status === InventoryOrderStatus.SHIPPED
                ? 'in transit'
                : to.status === InventoryOrderStatus.RECEIVED
                  ? 'delivered'
                  : to.status === InventoryOrderStatus.COMPLETED
                    ? 'completed'
                    : 'cancelled'

          return {
            id: to.id,
            trackingIdNumber: to.name,
            trackingId: to.name || `TO-${to.id}`,
            orderType: 'transfer',
            customer: {
              id: to.warehouseId,
              firstName: 'Transfer to',
              lastName: to.warehouse?.name || 'Destination Warehouse',
            },
            warehouseId: to.transferOrder?.fromWarehouseId,
            warehouse: to.transferOrder?.fromWarehouse,
            destinationWarehouse: to.warehouse,
            shippingAddress:
              to.warehouse?.address?.addressLine || to.warehouse?.name || 'Warehouse Transfer',
            latestStatus: mappedStatus,
            status: mappedStatus,
            items: to.items,
            releaseForms: to.releaseForms,
            createdAt: to.createdAt,
            isPaymentApproved: true,
            shippingMethod: 'delivery',
          }
        })

        if (request.page === 1) {
          result.data = [...serializedTransferOrders, ...result.data]
          result.meta.total = Number(result.meta.total) + serializedTransferOrders.length
        }
      }
    }

    return result
  }

  async createReleaseForm(
    request: CreateCustomerOrderReleaseRequest,
    userId: string,
    actor?: User,
    ctx?: HttpContext
  ) {
    logger.info('Requesting to CustomerOrderReleasesService', request)

    const order = await CustomerOrder.query()
      .where('id', request.customerOrderId)
      .preload('items')
      .preload('statusHistory', (query) => query.orderBy('created_at', 'desc'))
      .first()

    if (!order) {
      const invOrder = await InventoryOrder.query()
        .where('id', request.customerOrderId)
        .preload('transferOrder', (toQuery) => toQuery.preload('fromWarehouse'))
        .preload('warehouse')
        .preload('items', (iQuery) =>
          iQuery.preload('variation', (vQuery) => vQuery.preload('product'))
        )
        .preload('releaseForms', (rfQuery) => rfQuery.preload('items'))
        .first()

      if (invOrder && invOrder.type === InventoryOrderType.TRANSFER) {
        return await this.createTransferOrderReleaseForm(invOrder, request, userId, actor, ctx)
      }

      throw new Exception('Order not found', { status: 404 })
    }

    if (!order.isPaymentApproved) {
      throw new Exception('Cannot create release form before payment approval')
    }

    await this.assertCheckerIsEligible(request.checkedBy, request.warehouseId)

    if (
      order.status !== CustomerOrderStatus.FOR_PICKUP &&
      order.status !== CustomerOrderStatus.FOR_DELIVERY &&
      order.status !== CustomerOrderStatus.PARTIALLY_READY_FOR_PICKUP &&
      order.status !== CustomerOrderStatus.PARTIALLY_READY_FOR_DELIVERY
    ) {
      throw new Exception(
        'Order must be FOR_PICKUP, FOR_DELIVERY, or PARTIALLY_READY before creating a release form'
      )
    }

    if (order.warehouseId !== null && order.warehouseId !== request.warehouseId) {
      logger.warn('Order ID does not match the provided warehouse ID', {
        orderId: request.customerOrderId,
        warehouseId: request.warehouseId,
      })
      throw new Exception('Order ID does not match the provided warehouse ID')
    }

    const result = await db.transaction(async (trx) => {
      logger.info('Starting transaction for creating release form for order ID: %s', order.id)

      const now = DateTime.now()
      const startOfCurrentMonth = now.startOf('month')

      const maxReleaseForm = await ReleaseForm.query({ client: trx })
        .where('created_at', '>=', startOfCurrentMonth.toSQL())
        .orderBy('release_number', 'desc')
        .first()

      const releaseNumber = maxReleaseForm ? maxReleaseForm.releaseNumber + 1 : 1
      const month = now.toFormat('MM')
      const year = now.toFormat('yyyy')
      const formattedNum = String(releaseNumber).padStart(3, '0')
      const releaseName = `REL-${month}-${year}-${formattedNum}`

      const releaseForm = new ReleaseForm()
      releaseForm.orderId = order.id
      releaseForm.warehouseId = request.warehouseId
      releaseForm.releaseNumber = releaseNumber
      releaseForm.releaseName = releaseName
      releaseForm.releasedBy = userId
      releaseForm.checkedBy = request.checkedBy
      releaseForm.useTransaction(trx)

      await releaseForm.save()
      logger.info('Created release form %s (%s)', releaseForm.id, releaseName)

      for (const [itemIdStr, releaseQty] of Object.entries(request.items)) {
        const itemId = Number(itemIdStr)
        const orderItem = order.items.find((i) => i.id === itemId)

        if (!orderItem) {
          logger.warn('Requested item does not belong to the customer order', {
            orderId: order.id,
            itemId,
          })
          throw new Exception(`Item ID ${itemId} does not belong to Customer Order ${order.id}`)
        }

        const remainingQty = orderItem.quantity - orderItem.releasedQuantity
        if (releaseQty > remainingQty) {
          logger.warn('Requested release quantity exceeds remaining quantity', {
            orderId: order.id,
            itemId,
            requested: releaseQty,
            remaining: remainingQty,
          })
          throw new Exception(
            `Cannot release ${releaseQty} for Item ID ${itemId}. Only ${remainingQty} remaining.`
          )
        }

        // Guard: cannot release more than what's been allocated by the FIFO engine
        const releasableFromAllocation = orderItem.allocatedQuantity - orderItem.releasedQuantity
        if (releaseQty > releasableFromAllocation) {
          logger.warn('Requested release quantity exceeds allocated quantity', {
            orderId: order.id,
            itemId,
            requested: releaseQty,
            allocated: orderItem.allocatedQuantity,
            alreadyReleased: orderItem.releasedQuantity,
            releasable: releasableFromAllocation,
          })
          throw new Exception(
            `Cannot release ${releaseQty} for Item ID ${itemId}. Only ${releasableFromAllocation} units are allocated and available for release.`
          )
        }

        orderItem.releasedQuantity += releaseQty
        orderItem.useTransaction(trx)
        await orderItem.save()

        if (orderItem.variationId === null) {
          throw new Exception(`Order item ${orderItem.id} has no variation ID`)
        }

        // Reduce on-hand stock and write a movement record via StocksService.
        // Negative quantity = stock leaving the warehouse (sale/release).
        const salesOrderRefId =
          order.trackingIdNumber !== null
            ? `ORD-${String(order.trackingIdNumber).padStart(6, '0')}`
            : order.id

        await this.stocks.updateStock(
          request.warehouseId,
          orderItem.variationId,
          -releaseQty,
          (orderItem.supply as SupplyType) ?? SupplyType.GOOD,
          StockMovementTransaction.SALE,
          StockMovementReference.SalesOrder,
          salesOrderRefId,
          trx
        )

        // Release the reservation that was placed when the order was allocated.
        await this.stocks.unreserveStock(
          request.warehouseId,
          orderItem.variationId,
          releaseQty,
          trx,
          { allowPartial: true }
        )

        const formItem = new ReleaseItem()
        formItem.releaseFormId = releaseForm.id
        formItem.orderItemId = orderItem.id
        formItem.quantity = releaseQty
        formItem.useTransaction(trx)
        await formItem.save()

        // Persist allocation(s) from inventory receipts to this release item.
        // We select candidate receipt lines (inventory_order_items) for the same
        // variation and warehouse, lock them FOR UPDATE to avoid concurrent allocation
        // races, then consume available received quantities.
        const savepointName = `alloc_sp_${itemId}_${Date.now()}`
        await trx.rawQuery(`SAVEPOINT ${savepointName}`)
        try {
          const receiptRowsResult = await trx.rawQuery(
            `SELECT ioi.id, COALESCE(ioi.received, ioi.expected_amount, 0) as received, ioi.variation_id
             FROM inventory_order_items as ioi
             JOIN inventory_orders as io ON io.id = ioi.inventory_order_id
             WHERE io.warehouse_id = ?
               AND io.type = 'purchase'
               AND ioi.variation_id = ?
             ORDER BY ioi.created_at ASC
             FOR UPDATE OF ioi`,
            [request.warehouseId, orderItem.variationId]
          )

          const receipts = receiptRowsResult.rows ?? []

          let remaining = releaseQty
          for (const r of receipts) {
            if (remaining <= 0) break
            // compute already allocated quantity for this receipt
            const allocSumRes = await trx.rawQuery(
              'SELECT COALESCE(SUM(quantity), 0) as allocated FROM release_allocations WHERE inventory_order_item_id = ?',
              [r.id]
            )
            const allocated = Number(allocSumRes.rows?.[0]?.allocated ?? 0)
            const available = Math.max(0, Number(r.received ?? 0) - allocated)
            if (available <= 0) continue
            const take = Math.min(available, remaining)

            await trx.rawQuery(
              'INSERT INTO release_allocations (release_item_id, order_item_id, inventory_order_item_id, quantity, created_at) VALUES (?, ?, ?, ?, ?)',
              [formItem.id, orderItem.id, r.id, take, new Date()]
            )

            remaining -= take
          }

          // If remaining > 0 after attempting allocations, we leave it unallocated.
          // We still record the release and will rely on unit_cost fallback when computing COGS.

          // Ensure customer_order_items.unit_cost is set if not present: use weighted
          // allocations' receipt prices when available, else fallback to variation.buying_price.
          const existingUnitCostRes = await trx.rawQuery(
            'SELECT unit_cost FROM customer_order_items WHERE id = ?',
            [orderItem.id]
          )
          const existingUnitCost = existingUnitCostRes.rows?.[0]?.unit_cost
          if (existingUnitCost === null || existingUnitCost === undefined) {
            // try to compute weighted cost from allocations joined to any known source price
            const allocCostRes = await trx.rawQuery(
              `SELECT ra.quantity, ioi.id as receipt_id, ioi.expected_amount, ioi.received
               FROM release_allocations ra
               JOIN inventory_order_items ioi ON ioi.id = ra.inventory_order_item_id
               WHERE ra.order_item_id = ?`,
              [orderItem.id]
            )
            const allocRows = allocCostRes.rows ?? []
            // In current schema inventory_order_items do not store unit price; fall back to variation.buying_price
            let totalQty = 0
            let sumCostTimesQty = 0
            if (allocRows.length > 0) {
              const variationRes = await trx.rawQuery(
                'SELECT buying_price FROM variations WHERE id = ?',
                [orderItem.variationId]
              )
              const variationBuyingPrice = Number(variationRes.rows?.[0]?.buying_price ?? 0)
              for (const ar of allocRows) {
                const q = Number(ar.quantity ?? 0)
                totalQty += q
                // Use variation buying_price as proxy for per-receipt price when none exists
                sumCostTimesQty += variationBuyingPrice * q
              }
            }

            if (totalQty > 0) {
              const weighted = sumCostTimesQty / totalQty
              await trx.rawQuery(
                'UPDATE customer_order_items SET unit_cost = ?, cost_source = ? WHERE id = ?',
                [Number(weighted.toFixed(2)), 'inventory_receipt', orderItem.id]
              )
            } else {
              // fallback to variation buying_price
              const variationRes2 = await trx.rawQuery(
                'SELECT buying_price FROM variations WHERE id = ?',
                [orderItem.variationId]
              )
              const buyingPrice = Number(variationRes2.rows?.[0]?.buying_price ?? 0)
              if (buyingPrice > 0) {
                await trx.rawQuery(
                  'UPDATE customer_order_items SET unit_cost = ?, cost_source = ? WHERE id = ?',
                  [Number(buyingPrice.toFixed(2)), 'variation_avg', orderItem.id]
                )
              }
            }
          }

          await trx.rawQuery(`RELEASE SAVEPOINT ${savepointName}`)
        } catch (err) {
          await trx.rawQuery(`ROLLBACK TO SAVEPOINT ${savepointName}`)
          logger.warn(
            { err },
            'Allocation attempt failed while creating release form; continuing without allocations'
          )
        }

        logger.info(
          'Added %d quantity of item %d to release form %s',
          releaseQty,
          itemId,
          releaseForm.id
        )
      }

      const isFullyFulfilled = order.items.every((item) => item.releasedQuantity >= item.quantity)

      const latestStatus = await OrderStatusHistory.query({ client: trx })
        .where('order_id', order.id)
        .orderBy('created_at', 'desc')
        .first()

      if (latestStatus) {
        let newStatusVal: CustomerOrderStatus | null = null

        if (latestStatus.status === CustomerOrderStatus.FOR_DELIVERY) {
          newStatusVal = CustomerOrderStatus.IN_TRANSIT
        } else if (latestStatus.status === CustomerOrderStatus.FOR_PICKUP && isFullyFulfilled) {
          newStatusVal = CustomerOrderStatus.COMPLETED
        }

        if (newStatusVal) {
          const newStatus = new OrderStatusHistory()
          newStatus.orderId = order.id
          newStatus.status = newStatusVal
          newStatus.useTransaction(trx)
          await newStatus.save()

          logger.info(
            'Order %s status updated from %s to %s',
            order.id,
            latestStatus.status,
            newStatusVal
          )

          // Send customer notification for release transitions
          if (order.userId) {
            const trackingId = order.trackingId
            if (newStatusVal === CustomerOrderStatus.IN_TRANSIT) {
              this.notifications
                .create({
                  userId: order.userId,
                  title: 'Order Out for Delivery',
                  content: `Your order ${trackingId} has been released and is out for delivery! Please prepare to receive it today.`,
                  actionUrl: `/account/orders/${order.id}/details`,
                  notificationType: 'ORDER_IN_TRANSIT',
                })
                .catch((err) => logger.error({ err }, 'Failed to send in-transit notification'))
            } else if (newStatusVal === CustomerOrderStatus.COMPLETED) {
              this.notifications
                .create({
                  userId: order.userId,
                  title: 'Order Completed',
                  content: `Your order ${trackingId} has been successfully picked up. Thank you for your purchase!`,
                  actionUrl: `/account/orders/${order.id}/details`,
                  notificationType: 'ORDER_COMPLETED',
                })
                .catch((err) =>
                  logger.error({ err }, 'Failed to send order-completed notification')
                )
            }
          }
        }
      }

      const queue = await WarehouseReleaseQueue.query({ client: trx })
        .where('customer_order_tracking_id', order.trackingIdNumber)
        .where('warehouse_id', request.warehouseId)
        .whereIn('status', [
          WarehouseReleaseQueueStatus.WAITING,
          WarehouseReleaseQueueStatus.PROCESSING,
        ])
        .first()

      if (queue) {
        queue.status = WarehouseReleaseQueueStatus.COMPLETED
        queue.completedAt = DateTime.now()
        queue.useTransaction(trx)
        await queue.save()
        logger.info('Queue item %d marked as completed', queue.id)
      }

      logger.info('Release form creation workflow completed successfully for order %s', order.id)

      if (order.shippingMethod !== 'pickup') {
        const delivery = new Delivery()
        delivery.releaseId = releaseForm.id
        delivery.status = DeliveryStatus.IN_TRANSIT
        delivery.note = 'Items released from warehouse and out for delivery'
        delivery.courier = request.courier?.trim() || null
        delivery.plate = (request.plateNumber || request.plate)?.trim() || null
        delivery.useTransaction(trx)
        await delivery.save()
      }

      if (actor) {
        await this.audit.log(actor, {
          event: 'customer_order.release_form_created',
          auditableType: 'ReleaseForm',
          auditableId: releaseForm.id,
          newValues: releaseForm.toJSON(),
          ctx,
        })
      }

      await trx.commit()

      const fileIds = [...(request.evidenceFileIds ?? []), ...(request.imageFileIds ?? [])]
      if (fileIds.length > 0) {
        await this.filesService.associateFiles(fileIds, releaseForm.id, userId)
      }

      return releaseForm
    })

    // Note: PDFs are generated on-demand when downloaded/printed to avoid CPU blocking on release creation

    // Broadcast update AFTER transaction is committed
    if (request.warehouseId) {
      await this.queueService.broadcastQueueUpdate(request.warehouseId)
    }

    return result
  }

  async createTransferOrderReleaseForm(
    order: InventoryOrder,
    request: CreateCustomerOrderReleaseRequest,
    userId: string,
    actor?: User,
    ctx?: HttpContext
  ) {
    if (!order.transferOrder) {
      throw new Exception('Transfer order details not found', { status: 400 })
    }

    const fromWarehouseId = order.transferOrder.fromWarehouseId
    if (fromWarehouseId !== request.warehouseId) {
      throw new Exception(
        'Release warehouse ID does not match the origin warehouse of this transfer order',
        { status: 400 }
      )
    }

    if (
      order.status !== InventoryOrderStatus.PENDING &&
      order.status !== InventoryOrderStatus.SHIPPED
    ) {
      throw new Exception('Transfer order must be pending or shipped to create a release form', {
        status: 400,
      })
    }

    await this.assertCheckerIsEligible(request.checkedBy, request.warehouseId)

    if (!order.items || order.items.length === 0) {
      await order.load('items', (iQuery) =>
        iQuery.preload('variation', (vQuery) => vQuery.preload('product'))
      )
    }

    const itemsToRelease = Object.entries(request.items)
      .map(([itemIdStr, qty]) => ({ itemId: Number(itemIdStr), releaseQty: Number(qty) }))
      .filter((i) => i.releaseQty > 0)

    if (itemsToRelease.length === 0) {
      throw new Exception('At least one item must have a quantity greater than zero to release', {
        status: 400,
      })
    }

    const result = await db.transaction(async (trx) => {
      logger.info(
        'Starting transaction for creating transfer order release form for ID: %s',
        order.id
      )

      const now = DateTime.now()
      const startOfCurrentMonth = now.startOf('month')

      const maxReleaseForm = await ReleaseForm.query({ client: trx })
        .where('created_at', '>=', startOfCurrentMonth.toSQL())
        .orderBy('release_number', 'desc')
        .first()

      const releaseNumber = maxReleaseForm ? maxReleaseForm.releaseNumber + 1 : 1
      const month = now.toFormat('MM')
      const year = now.toFormat('yyyy')
      const formattedNum = String(releaseNumber).padStart(3, '0')
      const releaseName = `REL-${month}-${year}-${formattedNum}`

      const releaseForm = new ReleaseForm()
      releaseForm.inventoryOrderId = order.id
      releaseForm.orderId = null
      releaseForm.warehouseId = request.warehouseId
      releaseForm.releaseNumber = releaseNumber
      releaseForm.releaseName = releaseName
      releaseForm.releasedBy = userId
      releaseForm.checkedBy = request.checkedBy
      releaseForm.useTransaction(trx)
      await releaseForm.save()

      logger.info('Created transfer release form %s (%s)', releaseForm.id, releaseName)

      // Calculate previously released quantity per inventory order item inside transaction
      const existingReleases = await ReleaseForm.query({ client: trx })
        .where('inventory_order_id', order.id)
        .whereNot('status', CustomerOrderReleaseStatus.CANCELLED)
        .preload('items')

      const alreadyReleasedByItemId = new Map<number, number>()
      for (const rf of existingReleases) {
        for (const item of rf.items || []) {
          if (item.inventoryOrderItemId) {
            const cur = alreadyReleasedByItemId.get(item.inventoryOrderItemId) ?? 0
            alreadyReleasedByItemId.set(item.inventoryOrderItemId, cur + item.quantity)
          }
        }
      }

      // Enforce full transfer dispatch: items to be transferred cannot be less than what is specified to be sent.
      for (const orderItem of order.items) {
        const alreadyReleased = alreadyReleasedByItemId.get(orderItem.id) ?? 0
        const remainingQty = orderItem.expectedAmount - alreadyReleased

        if (remainingQty > 0) {
          const itemsMap = request.items as Record<string | number, number>
          const submittedQty = itemsMap[orderItem.id] ?? itemsMap[String(orderItem.id)]
          if (submittedQty === undefined || submittedQty === null) {
            throw new Exception(
              `Transfer orders must be released in full. Missing item ID ${orderItem.id} with ${remainingQty} units remaining to be transferred.`,
              { status: 400 }
            )
          }

          const parsedQty = Number(submittedQty)
          if (parsedQty < remainingQty) {
            throw new Exception(
              `Transfer order items cannot be released with less than the specified quantity. Item ID ${orderItem.id} requires releasing all ${remainingQty} units (attempted: ${parsedQty}).`,
              { status: 400 }
            )
          }

          if (parsedQty > remainingQty) {
            throw new Exception(
              `Cannot release ${parsedQty} for Item ID ${orderItem.id}. Only ${remainingQty} remaining.`,
              { status: 400 }
            )
          }
        }
      }

      // Ensure no unrecognized items are present in request.items
      for (const [itemIdStr] of Object.entries(request.items)) {
        const itemId = Number(itemIdStr)
        const exists = order.items.some((i) => i.id === itemId)
        if (!exists) {
          throw new Exception(`Item ID ${itemId} does not belong to Transfer Order ${order.id}`, {
            status: 400,
          })
        }
      }

      for (const orderItem of order.items) {
        const alreadyReleased = alreadyReleasedByItemId.get(orderItem.id) ?? 0
        const releaseQty = orderItem.expectedAmount - alreadyReleased
        if (releaseQty <= 0) continue

        // 1. Deduct stock from origin warehouse and consume FIFO batches
        await this.stocks.updateStock(
          fromWarehouseId,
          orderItem.variationId,
          -releaseQty,
          orderItem.supply ?? SupplyType.GOOD,
          StockMovementTransaction.TRANSFER,
          StockMovementReference.TransferOrder,
          order.name || `TO-${order.id}`,
          trx
        )

        // 2. Unreserve stock from origin warehouse
        await this.stocks.unreserveStock(fromWarehouseId, orderItem.variationId, releaseQty, trx, {
          allowPartial: true,
        })

        // 3. Create ReleaseItem
        const formItem = new ReleaseItem()
        formItem.releaseFormId = releaseForm.id
        formItem.inventoryOrderItemId = orderItem.id
        formItem.orderItemId = null
        formItem.quantity = releaseQty
        formItem.useTransaction(trx)
        await formItem.save()
      }

      // Update Transfer Order status to SHIPPED
      order.useTransaction(trx).status = InventoryOrderStatus.SHIPPED
      await order.save()

      // Create Delivery record in IN_TRANSIT status
      const delivery = new Delivery()
      delivery.releaseId = releaseForm.id
      delivery.status = DeliveryStatus.IN_TRANSIT
      delivery.note = `Transfer items released from ${order.transferOrder.fromWarehouse?.name || 'origin'} to ${order.warehouse?.name || 'destination'}`
      delivery.courier = request.courier?.trim() || null
      delivery.plate = (request.plateNumber || request.plate)?.trim() || null
      delivery.useTransaction(trx)
      await delivery.save()

      if (actor) {
        await this.audit.log(actor, {
          event: 'transfer_order.release_form_created',
          auditableType: 'ReleaseForm',
          auditableId: releaseForm.id,
          newValues: releaseForm.toJSON(),
          ctx,
        })
      }

      await trx.commit()

      const fileIds = [...(request.evidenceFileIds ?? []), ...(request.imageFileIds ?? [])]
      if (fileIds.length > 0) {
        await this.filesService.associateFiles(fileIds, releaseForm.id, userId)
      }

      return releaseForm
    })

    // Note: PDFs are generated on-demand when downloaded/printed to avoid CPU blocking on release creation

    if (request.warehouseId) {
      await this.queueService.broadcastQueueUpdate(request.warehouseId)
    }

    return result
  }

  async getOrderReleases(orderId: string) {
    logger.info(`Fetching customer order and its release forms for order ID: ${orderId}`)
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(orderId)

    const order = await CustomerOrder.query()
      .where((q) => {
        if (isUuid) {
          q.where('id', orderId)
        } else {
          q.where('tracking_id_number', orderId)
        }
      })
      .preload('customer', (customerQuery) => {
        customerQuery.preload('customerProfile')
      })
      .preload('items', (itemsQuery) => {
        itemsQuery.preload('variation', (variationQuery) => {
          variationQuery.preload('product', (productQuery) => {
            productQuery.preload('category')
          })
        })
      })
      .preload('statusHistory')
      .preload('warehouse')
      .preload('queue')
      .preload('releaseForms', (releaseQuery) => {
        releaseQuery
          .preload('releaser', (rq) => rq.preload('roles'))
          .preload('checker', (cq) => cq.preload('roles'))
          .preload('imagesRelation')
          .preload('videosRelation')
          .preload('deliveries', (deliveryQuery) => {
            deliveryQuery
              .preload('imagesRelation')
              .preload('videosRelation')
              .orderBy('created_at', 'desc')
          })
          .preload('items', (itemQuery) => {
            itemQuery.preload('orderItem', (orderItemQuery) => {
              orderItemQuery.preload('variation', (variationQuery) => {
                variationQuery.preload('product', (productQuery) => {
                  productQuery.preload('category')
                })
              })
            })
          })
          .orderBy('created_at', 'desc')
      })
      .first()

    if (!order) {
      const invOrder = await InventoryOrder.query()
        .where((q) => {
          if (isUuid) {
            q.where('id', orderId)
          } else {
            q.where('name', orderId)
          }
        })
        .where('type', InventoryOrderType.TRANSFER)
        .preload('warehouse', (whQuery) => whQuery.preload('address'))
        .preload('transferOrder', (toQuery) =>
          toQuery.preload('fromWarehouse', (fwhQuery) => fwhQuery.preload('address'))
        )
        .preload('items', (itemsQuery) => {
          itemsQuery.preload('variation', (variationQuery) => {
            variationQuery.preload('product', (productQuery) => {
              productQuery.preload('category')
            })
          })
        })
        .preload('releaseForms', (releaseQuery) => {
          releaseQuery
            .preload('releaser', (rq) => rq.preload('roles'))
            .preload('checker', (cq) => cq.preload('roles'))
            .preload('imagesRelation')
            .preload('videosRelation')
            .preload('deliveries', (deliveryQuery) => {
              deliveryQuery
                .preload('imagesRelation')
                .preload('videosRelation')
                .orderBy('created_at', 'desc')
            })
            .preload('items', (itemQuery) => {
              itemQuery.preload('inventoryOrderItem', (ioiQuery) => {
                ioiQuery.preload('variation', (variationQuery) => {
                  variationQuery.preload('product', (productQuery) => {
                    productQuery.preload('category')
                  })
                })
              })
            })
            .orderBy('created_at', 'desc')
        })
        .first()

      if (!invOrder) {
        throw new Exception('Order not found', { status: 404 })
      }

      if (invOrder.releaseForms) {
        const urlPromises: Promise<void>[] = []
        for (const form of invOrder.releaseForms) {
          if (form.imagesRelation && Array.isArray(form.imagesRelation)) {
            for (const f of form.imagesRelation) {
              urlPromises.push(
                this.filesService.getUrl(f).then((url) => {
                  f.url = url
                })
              )
            }
          }
          if (form.videosRelation && Array.isArray(form.videosRelation)) {
            for (const f of form.videosRelation) {
              urlPromises.push(
                this.filesService.getUrl(f).then((url) => {
                  f.url = url
                })
              )
            }
          }
          if (form.deliveries && Array.isArray(form.deliveries)) {
            for (const del of form.deliveries) {
              if (del.imagesRelation && Array.isArray(del.imagesRelation)) {
                for (const f of del.imagesRelation) {
                  urlPromises.push(
                    this.filesService.getUrl(f).then((url) => {
                      f.url = url
                    })
                  )
                }
              }
              if (del.videosRelation && Array.isArray(del.videosRelation)) {
                for (const f of del.videosRelation) {
                  urlPromises.push(
                    this.filesService.getUrl(f).then((url) => {
                      f.url = url
                    })
                  )
                }
              }
            }
          }
        }
        if (urlPromises.length > 0) {
          await Promise.all(urlPromises)
        }
      }

      // Calculate released quantity per inventory order item
      const releasedMap = new Map<number, number>()
      for (const rf of invOrder.releaseForms || []) {
        if (rf.status === CustomerOrderReleaseStatus.CANCELLED) continue
        for (const ri of rf.items || []) {
          if (ri.inventoryOrderItemId) {
            const c = releasedMap.get(ri.inventoryOrderItemId) ?? 0
            releasedMap.set(ri.inventoryOrderItemId, c + ri.quantity)
          }
        }
      }

      const mappedStatus =
        invOrder.status === InventoryOrderStatus.PENDING
          ? 'for delivery'
          : invOrder.status === InventoryOrderStatus.SHIPPED
            ? 'in transit'
            : invOrder.status === InventoryOrderStatus.RECEIVED
              ? 'delivered'
              : invOrder.status === InventoryOrderStatus.COMPLETED
                ? 'completed'
                : 'cancelled'

      const mappedItems = invOrder.items.map((item) => {
        const releasedQty = releasedMap.get(item.id) ?? 0
        return {
          id: item.id,
          variationId: item.variationId,
          quantity: item.expectedAmount,
          allocatedQuantity: item.expectedAmount,
          releasedQuantity: releasedQty,
          variation: item.variation,
          unitPrice: '0.00',
          discountTotal: '0.00',
        }
      })

      const releaseFormsJson = invOrder.releaseForms.map((rf) => {
        const rfJson = rf.toJSON() as any
        rfJson.items = (rf.items || []).map((ri) => ({
          id: ri.id,
          quantity: ri.quantity,
          orderItem: ri.inventoryOrderItem
            ? {
                id: ri.inventoryOrderItem.id,
                variationId: ri.inventoryOrderItem.variationId,
                quantity: ri.inventoryOrderItem.expectedAmount,
                variation: ri.inventoryOrderItem.variation,
              }
            : null,
        }))
        if (rf.imagesRelation && Array.isArray(rf.imagesRelation)) {
          rfJson.images = rf.imagesRelation.map((f: any) => ({
            id: f.id,
            url: f.url,
            imageUrl: f.url,
            order: f.sortOrder ?? 0,
          }))
        }
        if (rf.videosRelation && Array.isArray(rf.videosRelation)) {
          rfJson.videos = rf.videosRelation.map((f: any) => ({
            id: f.id,
            url: f.url,
            order: f.sortOrder ?? 0,
          }))
        }
        if (rf.deliveries && Array.isArray(rf.deliveries)) {
          rfJson.deliveries = rf.deliveries.map((del) => {
            const delJson = del.toJSON() as any
            if (del.imagesRelation && Array.isArray(del.imagesRelation)) {
              delJson.images = del.imagesRelation.map((f: any) => ({
                id: f.id,
                url: f.url,
                imageUrl: f.url,
                order: f.sortOrder ?? 0,
              }))
            }
            if (del.videosRelation && Array.isArray(del.videosRelation)) {
              delJson.videos = del.videosRelation.map((f: any) => ({
                id: f.id,
                url: f.url,
                order: f.sortOrder ?? 0,
              }))
            }
            return delJson
          })
        }
        return rfJson
      })

      return {
        id: invOrder.id,
        trackingIdNumber: invOrder.name,
        trackingId: invOrder.name || `TO-${invOrder.id}`,
        orderType: 'transfer',
        customer: {
          id: invOrder.warehouseId,
          firstName: 'Transfer to',
          lastName: invOrder.warehouse?.name || 'Destination Warehouse',
        },
        warehouseId: invOrder.transferOrder?.fromWarehouseId,
        warehouse: invOrder.transferOrder?.fromWarehouse,
        destinationWarehouse: invOrder.warehouse,
        shippingAddress:
          invOrder.warehouse?.address?.addressLine ||
          invOrder.warehouse?.name ||
          'Warehouse Transfer',
        latestStatus: mappedStatus,
        status: mappedStatus,
        isPaymentApproved: true,
        shippingMethod: 'delivery',
        items: mappedItems,
        releaseForms: releaseFormsJson,
        queue: null,
        createdAt: invOrder.createdAt,
      }
    }

    logger.info(`Successfully fetched release details for order ID: ${orderId}`)

    // Resolve image and video URLs on Lucid model instances before serialization
    if (order.releaseForms) {
      const urlPromises: Promise<void>[] = []
      for (const form of order.releaseForms) {
        if (form.imagesRelation && Array.isArray(form.imagesRelation)) {
          for (const f of form.imagesRelation) {
            urlPromises.push(
              this.filesService.getUrl(f).then((url) => {
                f.url = url
              })
            )
          }
        }
        if (form.videosRelation && Array.isArray(form.videosRelation)) {
          for (const f of form.videosRelation) {
            urlPromises.push(
              this.filesService.getUrl(f).then((url) => {
                f.url = url
              })
            )
          }
        }
        if (form.deliveries && Array.isArray(form.deliveries)) {
          for (const del of form.deliveries) {
            if (del.imagesRelation && Array.isArray(del.imagesRelation)) {
              for (const f of del.imagesRelation) {
                urlPromises.push(
                  this.filesService.getUrl(f).then((url) => {
                    f.url = url
                  })
                )
              }
            }
            if (del.videosRelation && Array.isArray(del.videosRelation)) {
              for (const f of del.videosRelation) {
                urlPromises.push(
                  this.filesService.getUrl(f).then((url) => {
                    f.url = url
                  })
                )
              }
            }
          }
        }
      }
      if (urlPromises.length > 0) {
        await Promise.all(urlPromises)
      }
    }

    const json = order.toJSON() as any

    if (json.releaseForms) {
      for (const form of json.releaseForms) {
        if (form.imagesRelation && Array.isArray(form.imagesRelation)) {
          form.images = form.imagesRelation.map((f: any) => ({
            id: f.id,
            url: f.url,
            imageUrl: f.url,
            order: f.sortOrder ?? 0,
          }))
        }
        if (form.videosRelation && Array.isArray(form.videosRelation)) {
          form.videos = form.videosRelation.map((f: any) => ({
            id: f.id,
            url: f.url,
            order: f.sortOrder ?? 0,
          }))
        }
        if (form.deliveries && Array.isArray(form.deliveries)) {
          for (const del of form.deliveries) {
            if (del.imagesRelation && Array.isArray(del.imagesRelation)) {
              del.images = del.imagesRelation.map((f: any) => ({
                id: f.id,
                url: f.url,
                imageUrl: f.url,
                order: f.sortOrder ?? 0,
              }))
            }
            if (del.videosRelation && Array.isArray(del.videosRelation)) {
              del.videos = del.videosRelation.map((f: any) => ({
                id: f.id,
                url: f.url,
                order: f.sortOrder ?? 0,
              }))
            }
          }
        }
      }
    }
    return json
  }

  async getEligibleCheckers(warehouseId: string) {
    logger.info('Fetching eligible checkers for warehouse %s', warehouseId)

    const now = DateTime.utc().toSQL()!

    const specificStaff = await User.query()
      .withScopes((scopes) => {
        scopes.ignoreDeleted()
        scopes.ignoreInactive()
      })
      .where('user_type', UserType.EMPLOYEE)
      .whereHas('warehouseScopes', (q) => {
        q.where('warehouse_id', warehouseId)
          .whereNull('revoked_at')
          .where((exp) => exp.whereNull('expires_at').orWhere('expires_at', '>', now))
      })
      .select('id', 'first_name', 'last_name', 'user_type')
      .preload('roles', (q) => q.preload('permissions'))

    const specificIds = specificStaff.map((s) => s.id)

    const allScopeQuery = User.query()
      .withScopes((scopes) => {
        scopes.ignoreDeleted()
        scopes.ignoreInactive()
      })
      .where('user_type', UserType.EMPLOYEE)
      .where('warehouse_scope', WarehouseScope.ALL)
      .where('is_active', true)
      .select('id', 'first_name', 'last_name', 'user_type')
      .preload('roles', (q) => q.preload('permissions'))

    if (specificIds.length > 0) {
      allScopeQuery.whereNotIn('id', specificIds)
    }

    const allScopeStaff = await allScopeQuery
    const combinedStaff = [...specificStaff, ...allScopeStaff]

    const eligible = combinedStaff.filter((user) =>
      user.roles.some((role) =>
        role.permissions.some((p) => p.name === '*' || p.name === PermissionAction.RELEASING_MANAGE)
      )
    )

    logger.info('eligible checkers retrieved', { warehouseId, count: eligible.length })

    return eligible.map((u) => ({
      id: u.id,
      firstName: u.firstName,
      lastName: u.lastName,
      roles: u.roles.map((r) => ({
        id: r.id,
        roleName: r.roleName,
        slug: r.slug,
      })),
    }))
  }

  private async assertCheckerIsEligible(
    checkedByUserId: string,
    warehouseId: string
  ): Promise<void> {
    const checker = await User.query().where('id', checkedByUserId).first()

    if (!checker) {
      throw new Exception('Selected checker does not exist')
    }

    if (checker.userType !== UserType.EMPLOYEE) {
      throw new Exception('Selected checker must be an employee')
    }

    if (!checker.isActive) {
      throw new Exception('Selected checker is not an active employee')
    }

    const isScopedHere =
      checker.warehouseScope === WarehouseScope.ALL ||
      (await this.warehouses.isUserAssignedToWarehouse(warehouseId, checker.id))

    if (!isScopedHere) {
      logger.warn('Checker is not scoped to the release warehouse', {
        checkedBy: checkedByUserId,
        warehouseId,
      })
      throw new Exception('Selected checker is not assigned to this warehouse')
    }

    const ctx = await AuthService.getAccessContext(checker.id, checker.userType)

    if (!ctx.permissions.includes(PermissionAction.RELEASING_MANAGE)) {
      logger.warn('Checker lacks releasing:manage permission', { checkedBy: checkedByUserId })
      throw new Exception(
        'Selected checker does not have permission to check releases (releasing:manage required)'
      )
    }
  }

  // --- Delegated PDF Downloads ---
  async downloadReleaseForm(
    releaseId: string
  ): Promise<{ pdfBuffer: Buffer; releaseName: string }> {
    return this.pdfService.downloadReleaseForm(releaseId)
  }

  async downloadDeliveryReceiptPdf(
    releaseId: string
  ): Promise<{ pdfBuffer: Buffer; releaseName: string }> {
    return this.pdfService.downloadDeliveryReceiptPdf(releaseId)
  }

  // --- Delegated Warehouse Release Queue ---
  async addToQueue(orderNumber: number, warehouseId: string, actor?: User, ctx?: HttpContext) {
    return this.queueService.addToQueue(orderNumber, warehouseId, actor, ctx)
  }

  async beginProcessing(queueId: number, actor?: User, ctx?: HttpContext) {
    return this.queueService.beginProcessing(queueId, actor, ctx)
  }

  async cancelProcessing(queueId: number, actor?: User, ctx?: HttpContext) {
    return this.queueService.cancelProcessing(queueId, actor, ctx)
  }

  async cancelQueue(queueId: number, actor?: User, ctx?: HttpContext) {
    return this.queueService.cancelQueue(queueId, actor, ctx)
  }

  async getQueue(warehouseId: string): Promise<WarehouseReleaseQueueDto[]> {
    return this.queueService.getQueue(warehouseId)
  }

  // --- Delegated Delivery Lifecycle & Restocking ---
  async confirmDelivery(
    orderId: string,
    request: {
      note?: string | null
      receivedBy?: string | null
      deliveryNotes?: string | null
      releaseId?: string | null
      deliveryId?: number | null
      evidenceFileIds?: string[]
    },
    actor?: User,
    ctx?: HttpContext
  ) {
    const { orderId: resOrderId } = await this.deliveriesService.confirmDelivery(
      orderId,
      request,
      actor,
      ctx
    )
    return await this.getOrderReleases(resOrderId)
  }

  async cancelDeliveryTransit(
    deliveryId: number,
    request: { reason: string; note?: string | null },
    actor?: User,
    ctx?: HttpContext
  ) {
    const { orderId } = await this.deliveriesService.cancelDeliveryTransit(
      deliveryId,
      request,
      actor,
      ctx
    )
    return await this.getOrderReleases(orderId)
  }

  async redispatchDelivery(
    deliveryId: number,
    request?: { courier?: string | null; note?: string | null },
    actor?: User,
    ctx?: HttpContext
  ) {
    const { orderId } = await this.deliveriesService.redispatchDelivery(
      deliveryId,
      request,
      actor,
      ctx
    )
    return await this.getOrderReleases(orderId)
  }

  async updateWhereabouts(
    deliveryId: number,
    request: { note: string; status?: DeliveryStatus },
    actor?: User,
    ctx?: HttpContext
  ) {
    return await this.deliveriesService.updateWhereabouts(deliveryId, request, actor, ctx)
  }

  async returnDeliveryToWarehouse(deliveryId: number, actor?: User, ctx?: HttpContext) {
    const { orderId } = await this.deliveriesService.returnDeliveryToWarehouse(
      deliveryId,
      actor,
      ctx
    )
    return await this.getOrderReleases(orderId)
  }
}
