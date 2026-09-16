import {
  type CreateCustomerOrderReleaseRequest,
  type CustomerOrderReleaseIndex,
} from '@pentacore/validators'
import logger from '@adonisjs/core/services/logger'
import CustomerOrder from '#models/customer_order'
import {
  CustomerOrderStatus,
  WarehouseReleaseQueueStatus,
  SupplyType,
  StockMovementTransaction,
  StockMovementReference,
  FileResourceType,
  FileType,
  type WarehouseReleaseQueueDto,
  UserType,
  PermissionAction,
  WarehouseScope,
} from '@pentacore/models'
import WarehouseReleaseQueue from '#models/warehouse_release_queue'
import ReleaseForm from '#models/release_form'
import StocksService from '#services/stocks_service'
import ReleaseItem from '#models/release_item'
import OrderStatusHistory from '#models/order_status_history'
import db from '@adonisjs/lucid/services/db'
import { inject } from '@adonisjs/core'
import { Exception } from '@adonisjs/core/exceptions'
import { DateTime } from 'luxon'
import puppeteer from 'puppeteer'
import { generateReleaseFormHtml } from '#templates/release_form_template'
import { generateDeliveryReceiptHtml } from '#templates/delivery_receipt_template'
import { NotificationsService } from '#services/notifications_service'
import transmit from '@adonisjs/transmit/services/main'
import drive from '@adonisjs/drive/services/main'
import { buffer as streamToBuffer } from 'node:stream/consumers'
import AuditService from '#services/audit_service'
import User from '#models/user'
import type { HttpContext } from '@adonisjs/core/http'
import { FilesService } from '#services/files_service'
import WarehousesService from './warehouses_service.ts'
import { AuthService } from './auth_service.ts'

@inject()
export class CustomerOrderReleasesService {
  constructor(
    protected notifications: NotificationsService,
    protected audit: AuditService,
    protected stocks: StocksService,
    protected filesService: FilesService,
    protected warehouses: WarehousesService
  ) {}

  private isPdfBuffer(value: Buffer): boolean {
    if (!value.length) return false
    return value.subarray(0, 4).toString('utf8') === '%PDF'
  }

  async index(request: CustomerOrderReleaseIndex) {
    logger.info('Requesting to CustomerOrderReleasesService', request)

    const query = CustomerOrder.query()
      .preload('customer')
      .preload('statusHistory', (q) => q.orderBy('created_at', 'desc').limit(5))
      .preload('warehouse')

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
    return paginated.toJSON()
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
      .firstOrFail()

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
        try {
          const receiptRowsResult = await trx.rawQuery(
            `SELECT ioi.id, COALESCE(ioi.received, ioi.expected_amount, 0) as received, ioi.variation_id
             FROM inventory_order_items as ioi
             JOIN inventory_orders as io ON io.id = ioi.inventory_order_id
             WHERE io.warehouse_id = ?
               AND io.type = 'purchase'
               AND ioi.variation_id = ?
             ORDER BY ioi.created_at ASC
             FOR UPDATE`,
            [request.warehouseId, orderItem.variationId]
          )

          const receipts = receiptRowsResult.rows ?? []

          let remaining = releaseQty
          for (const r of receipts) {
            if (remaining <= 0) break
            // compute already allocated quantity for this receipt
            const allocSumRes = await trx.rawQuery(
              'SELECT COALESCE(SUM(quantity), 0) as allocated FROM release_allocations WHERE inventory_order_item_id = ? FOR SHARE',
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
        } catch (err) {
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

      if (isFullyFulfilled) {
        const latestStatus = await OrderStatusHistory.query({ client: trx })
          .where('order_id', order.id)
          .orderBy('created_at', 'desc')
          .first()

        if (latestStatus) {
          let newStatusVal: CustomerOrderStatus | null = null

          if (latestStatus.status === CustomerOrderStatus.FOR_DELIVERY) {
            newStatusVal = CustomerOrderStatus.IN_TRANSIT
          } else if (latestStatus.status === CustomerOrderStatus.FOR_PICKUP) {
            newStatusVal = CustomerOrderStatus.COMPLETED
          }

          if (newStatusVal) {
            const newStatus = new OrderStatusHistory()
            newStatus.orderId = order.id
            newStatus.status = newStatusVal
            newStatus.useTransaction(trx)
            await newStatus.save()

            logger.info(
              'Order %s fully fulfilled. Status updated from %s to %s',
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

    // Generate and save PDF after transaction is completed
    try {
      this.downloadReleaseForm(result.id).catch((err) => {
        logger.error('Failed to pre-generate PDF for release form %s', result.id, err)
      })
    } catch (err) {
      logger.error('Error initiating PDF pre-generation for release form %s', result.id, err)
    }

    try {
      this.downloadDeliveryReceiptPdf(result.id).catch((err) => {
        logger.error(
          'Failed to pre-generate delivery receipt PDF for release form %s',
          result.id,
          err
        )
      })
    } catch (err) {
      logger.error(
        'Error initiating delivery receipt PDF pre-generation for release form %s',
        result.id,
        err
      )
    }

    // Broadcast update AFTER transaction is committed
    if (request.warehouseId) {
      await this.broadcastQueueUpdate(request.warehouseId)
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
      .firstOrFail()

    logger.info(`Successfully fetched release details for order ID: ${orderId}`)

    // Resolve image and video URLs on Lucid model instances before serialization
    if (order.releaseForms) {
      for (const form of order.releaseForms) {
        if (form.imagesRelation && Array.isArray(form.imagesRelation)) {
          for (const f of form.imagesRelation) {
            f.url = await this.filesService.getUrl(f)
          }
        }
        if (form.videosRelation && Array.isArray(form.videosRelation)) {
          for (const f of form.videosRelation) {
            f.url = await this.filesService.getUrl(f)
          }
        }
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

  async downloadReleaseForm(
    releaseId: string
  ): Promise<{ pdfBuffer: Buffer; releaseName: string }> {
    logger.info('Processing download request for release form ID: %s', releaseId)

    const releaseForm = await ReleaseForm.query()
      .where('id', releaseId)
      .preload('customerOrder', (query) => {
        query.preload('customer')
      })
      .preload('warehouse')
      .preload('items', (query) => {
        query.preload('orderItem', (oi) => {
          oi.preload('variation', (v) => {
            v.preload('product')
          })
        })
      })
      .preload('releaser', (rq) => rq.preload('roles'))
      .preload('checker', (cq) => cq.preload('roles'))
      .firstOrFail()

    const releaseName = releaseForm.releaseName || `release-form-${releaseId}`

    const existingPdf = await this.filesService.findForResource(
      FileResourceType.RELEASE_FORM,
      releaseId,
      FileType.PDF
    )
    if (existingPdf) {
      try {
        const exists = await drive.use(existingPdf.disk as any).exists(existingPdf.getPathOnDisk())
        if (exists) {
          logger.info('Serving existing PDF from storage for release ID: %s', releaseId)
          const pdfStream = await drive
            .use(existingPdf.disk as any)
            .getStream(existingPdf.getPathOnDisk())
          const pdfBuffer = Buffer.from(await streamToBuffer(pdfStream))

          if (this.isPdfBuffer(pdfBuffer)) {
            return { pdfBuffer, releaseName }
          }

          logger.warn(
            'Stored PDF is invalid/corrupt for release ID: %s. Regenerating release form PDF.',
            releaseId
          )
        } else {
          logger.warn(
            'PDF path exists in DB but file not found on disk for release ID: %s',
            releaseId
          )
        }
      } catch (err) {
        logger.error('Error reading PDF from storage for release ID: %s', releaseId, err)
      }
    }

    // 2. Generate PDF if it doesn't exist or failed to load from storage
    logger.info('Generating new PDF for release ID: %s', releaseId)
    const pdfBuffer = await this.generateReleaseFormBuffer(releaseForm)

    // 3. Save to storage for future requests via FilesService
    try {
      const fileName = `releases/pdfs/${releaseName}_${DateTime.now().toMillis()}.pdf`
      await this.filesService.uploadBuffer(pdfBuffer, fileName, {
        resourceType: FileResourceType.RELEASE_FORM,
        resourceId: releaseId,
        fileType: FileType.PDF,
      })
      logger.info('Saved generated PDF to storage: %s', fileName)
    } catch (err) {
      logger.error('Failed to save generated PDF to storage for release ID: %s', releaseId, err)
      // We still return the buffer even if storage fails
    }

    return { pdfBuffer, releaseName }
  }

  private async generateReleaseFormBuffer(releaseForm: ReleaseForm): Promise<Buffer> {
    const htmlContent = generateReleaseFormHtml(releaseForm)

    const launchOptions: Parameters<typeof puppeteer.launch>[0] = {
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
    }
    if (process.env.PUPPETEER_EXECUTABLE_PATH) {
      launchOptions.executablePath = process.env.PUPPETEER_EXECUTABLE_PATH
    } else {
      launchOptions.channel = 'chrome'
    }

    const browser = await puppeteer.launch(launchOptions)

    try {
      const page = await browser.newPage()
      await page.setContent(htmlContent, { waitUntil: 'domcontentloaded' })

      const pdfBuffer = await page.pdf({
        format: 'A4',
        landscape: true,
        printBackground: true,
      })

      logger.info('Successfully generated PDF buffer for release ID: %s', releaseForm.id)
      return Buffer.from(pdfBuffer)
    } finally {
      await browser.close()
    }
  }

  async downloadDeliveryReceiptPdf(
    releaseId: string
  ): Promise<{ pdfBuffer: Buffer; releaseName: string }> {
    logger.info('Processing delivery receipt download request for release ID: %s', releaseId)

    const releaseForm = await ReleaseForm.query()
      .where('id', releaseId)
      .preload('customerOrder', (query) => {
        query.preload('customer', (customerQuery) => {
          customerQuery.preload('customerProfile')
        })
      })
      .preload('warehouse')
      .preload('items', (query) => {
        query.preload('orderItem', (oi) => {
          oi.preload('variation', (v) => {
            v.preload('product', (pq) => pq.preload('category'))
          })
        })
      })
      .preload('releaser', (rq) => rq.preload('roles'))
      .preload('checker', (cq) => cq.preload('roles'))
      .firstOrFail()

    // Storage path prefix — unchanged from existing convention
    const releaseName = releaseForm.releaseName
      ? `${releaseForm.releaseName}-delivery-receipt`
      : `delivery-receipt-${releaseId}`

    // Download-facing filename: DR-MM-YYYY-NNN
    const downloadName = releaseForm.createdAt
      ? `DR-${releaseForm.createdAt.toFormat('MM')}-${releaseForm.createdAt.toFormat('yyyy')}-${String(releaseForm.releaseNumber).padStart(3, '0')}`
      : `DR-${releaseId}`

    const existingPdf = await this.filesService.findForResource(
      FileResourceType.DELIVERY_RECEIPT,
      releaseId,
      FileType.PDF
    )
    if (existingPdf) {
      try {
        const exists = await drive.use(existingPdf.disk as any).exists(existingPdf.getPathOnDisk())
        if (exists) {
          logger.info(
            'Serving existing delivery receipt PDF from storage for release ID: %s',
            releaseId
          )
          const pdfStream = await drive
            .use(existingPdf.disk as any)
            .getStream(existingPdf.getPathOnDisk())
          const pdfBuffer = Buffer.from(await streamToBuffer(pdfStream))

          if (this.isPdfBuffer(pdfBuffer)) {
            return { pdfBuffer, releaseName: downloadName } // ← must say downloadName
          }

          logger.warn(
            'Stored delivery receipt PDF is invalid/corrupt for release ID: %s. Regenerating.',
            releaseId
          )
        } else {
          logger.warn(
            'Delivery receipt PDF path exists in DB but file not found on disk for release ID: %s',
            releaseId
          )
        }
      } catch (err) {
        logger.error(
          'Error reading delivery receipt PDF from storage for release ID: %s',
          releaseId,
          err
        )
      }
    }

    logger.info('Generating new delivery receipt PDF for release ID: %s', releaseId)
    const pdfBuffer = await this.generateDeliveryReceiptBuffer(releaseForm)

    try {
      const fileName = `releases/delivery-receipts/${releaseName}_${DateTime.now().toMillis()}.pdf`
      await this.filesService.uploadBuffer(pdfBuffer, fileName, {
        resourceType: FileResourceType.DELIVERY_RECEIPT,
        resourceId: releaseId,
        fileType: FileType.PDF,
      })
      logger.info('Saved generated delivery receipt PDF to storage: %s', fileName)
    } catch (err) {
      logger.error(
        'Failed to save generated delivery receipt PDF to storage for release ID: %s',
        releaseId,
        err
      )
    }

    return { pdfBuffer, releaseName: downloadName } // ← must say downloadName
  }

  private async generateDeliveryReceiptBuffer(releaseForm: ReleaseForm): Promise<Buffer> {
    const preparedByName = releaseForm.releaser
      ? `${releaseForm.releaser.firstName} ${releaseForm.releaser.lastName}`.trim().toUpperCase()
      : undefined
    const checkByName = releaseForm.checker
      ? `${releaseForm.checker.firstName} ${releaseForm.checker.lastName}`.trim().toUpperCase()
      : undefined

    let salesManagerName: string | undefined
    try {
      const auditLog = await db
        .from('audit_logs')
        .where('event', 'quotation.created')
        .where('auditable_type', 'CustomerOrder')
        .where('auditable_id', releaseForm.customerOrder.id)
        .first()

      if (auditLog?.actor_id) {
        const salesManagerUser = await User.find(auditLog.actor_id)
        if (salesManagerUser) {
          salesManagerName = `${salesManagerUser.firstName} ${salesManagerUser.lastName}`.trim()
        }
      }
    } catch {
      // Ignore if audit log lookup fails, falls back to ONLINE ORDER
    }

    const htmlContent = generateDeliveryReceiptHtml(
      releaseForm,
      preparedByName,
      checkByName,
      salesManagerName
    )

    const launchOptions: Parameters<typeof puppeteer.launch>[0] = {
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
    }
    if (process.env.PUPPETEER_EXECUTABLE_PATH) {
      launchOptions.executablePath = process.env.PUPPETEER_EXECUTABLE_PATH
    } else {
      launchOptions.channel = 'chrome'
    }

    const browser = await puppeteer.launch(launchOptions)

    try {
      const page = await browser.newPage()
      await page.setContent(htmlContent, { waitUntil: 'domcontentloaded' })

      const pdfBuffer = await page.pdf({
        width: '210mm',
        height: '297mm',
        landscape: false,
        printBackground: true,
      })

      logger.info(
        'Successfully generated delivery receipt PDF buffer for release ID: %s',
        releaseForm.id
      )
      return Buffer.from(pdfBuffer)
    } finally {
      await browser.close()
    }
  }

  async addToQueue(orderNumber: number, warehouseId: string, actor?: User, ctx?: HttpContext) {
    logger.info('adding order %d to %s queue', orderNumber, warehouseId)

    const order = await CustomerOrder.query()
      .where('trackingIdNumber', orderNumber)
      .preload('statusHistory', (query) => query.orderBy('created_at', 'desc'))
      .firstOrFail()

    if (!order.isPaymentApproved) {
      throw new Exception('Cannot queue order before payment approval')
    }

    if (
      order.status !== CustomerOrderStatus.FOR_PICKUP &&
      order.status !== CustomerOrderStatus.FOR_DELIVERY &&
      order.status !== CustomerOrderStatus.PARTIALLY_READY_FOR_PICKUP &&
      order.status !== CustomerOrderStatus.PARTIALLY_READY_FOR_DELIVERY
    ) {
      throw new Exception('Only FOR_PICKUP, FOR_DELIVERY, or PARTIALLY_READY orders can be queued')
    }

    if (order.warehouseId !== null && order.warehouseId !== warehouseId) {
      logger.warn('Order number %d does not belong to warehouse %s', orderNumber, warehouseId)
      throw new Exception(`Order number ${orderNumber} does not belong to warehouse ${warehouseId}`)
    }

    const activeQueue = await WarehouseReleaseQueue.query()
      .where('customer_order_tracking_id', orderNumber)
      .whereIn('status', [
        WarehouseReleaseQueueStatus.WAITING,
        WarehouseReleaseQueueStatus.PROCESSING,
      ])
      .first()

    if (activeQueue) {
      throw new Exception(`Order is already in the queue line.`)
    }

    const newQueue = await WarehouseReleaseQueue.create({
      warehouseId: warehouseId,
      customerOrderTrackingId: orderNumber,
      status: WarehouseReleaseQueueStatus.WAITING,
    })

    if (actor) {
      await this.audit.log(actor, {
        event: 'release_queue.added',
        auditableType: 'WarehouseReleaseQueue',
        auditableId: newQueue.id.toString(),
        newValues: newQueue.toJSON(),
        ctx,
      })
    }

    await this.broadcastQueueUpdate(warehouseId)
  }

  async beginProcessing(queueId: number, actor?: User, ctx?: HttpContext) {
    logger.info('beginning processing for queue %d', queueId)

    const queue = await WarehouseReleaseQueue.findOrFail(queueId)
    const oldValues = queue.toJSON()

    queue.status = WarehouseReleaseQueueStatus.PROCESSING
    queue.startedAt = DateTime.now()
    await queue.save()
    logger.info('successfully started processing for queue %d', queueId)

    if (actor) {
      await this.audit.log(actor, {
        event: 'release_queue.processing_started',
        auditableType: 'WarehouseReleaseQueue',
        auditableId: queue.id.toString(),
        oldValues,
        newValues: queue.toJSON(),
        ctx,
      })
    }

    await this.broadcastQueueUpdate(queue.warehouseId)
  }

  async cancelProcessing(queueId: number, actor?: User, ctx?: HttpContext) {
    logger.info('cancelling queue for %d', queueId)

    const queue = await WarehouseReleaseQueue.findOrFail(queueId)
    const oldValues = queue.toJSON()

    queue.status = WarehouseReleaseQueueStatus.WAITING
    await queue.save()
    logger.info('successfully cancelled processing for %d', queueId)

    if (actor) {
      await this.audit.log(actor, {
        event: 'release_queue.processing_cancelled',
        auditableType: 'WarehouseReleaseQueue',
        auditableId: queue.id.toString(),
        oldValues,
        newValues: queue.toJSON(),
        ctx,
      })
    }

    await this.broadcastQueueUpdate(queue.warehouseId)
  }

  async cancelQueue(queueId: number, actor?: User, ctx?: HttpContext) {
    logger.info('cancelling queue for %d', queueId)

    const queue = await WarehouseReleaseQueue.findOrFail(queueId)
    const oldValues = queue.toJSON()

    queue.status = WarehouseReleaseQueueStatus.SKIPPED
    await queue.save()
    logger.info('successfully cancelled queue for %d', queueId)

    if (actor) {
      await this.audit.log(actor, {
        event: 'release_queue.cancelled',
        auditableType: 'WarehouseReleaseQueue',
        auditableId: queue.id.toString(),
        oldValues,
        newValues: queue.toJSON(),
        ctx,
      })
    }

    await this.broadcastQueueUpdate(queue.warehouseId)
  }

  async getQueue(warehouseId: string): Promise<WarehouseReleaseQueueDto[]> {
    logger.info('Retrieving warehouse queue for %s', warehouseId)

    const queue = await WarehouseReleaseQueue.query()
      .where('warehouse_id', warehouseId)
      .andWhereIn('status', [
        WarehouseReleaseQueueStatus.WAITING,
        WarehouseReleaseQueueStatus.PROCESSING,
      ])
      .preload('order', (q) => {
        q.preload('customer')
      })
      .orderBy('position', 'asc')

    logger.info('Successfully retrieved warehouse queue for %s', warehouseId)
    return queue.map((entry) => ({
      id: entry.id,
      warehouseId: entry.warehouseId,
      customerOrderTrackingId: entry.customerOrderTrackingId,
      customerName: entry.order
        ? `${entry.order.customer.firstName} ${entry.order.customer.lastName}`
        : 'Unknown',
      trackingId:
        entry.order?.trackingId ?? `ORD-${String(entry.customerOrderTrackingId).padStart(6, '0')}`,
      status: entry.status as WarehouseReleaseQueueStatus,
      position: entry.position,
      startedAt: entry.startedAt?.toISO() ?? null,
      completedAt: entry.completedAt?.toISO() ?? null,
      createdAt: entry.createdAt?.toISO() ?? '',
      updatedAt: entry.updatedAt?.toISO() ?? '',
    }))
  }

  private async broadcastQueueUpdate(warehouseId: string) {
    try {
      const queue = await this.getQueue(warehouseId)

      // Transmit payload must not include undefined values.
      const broadcastQueue: Array<Record<string, string | number | null>> = queue.map((entry) => ({
        id: entry.id,
        warehouseId: entry.warehouseId,
        customerOrderTrackingId: entry.customerOrderTrackingId,
        customerName: entry.customerName ?? null,
        trackingId: entry.trackingId ?? null,
        status: entry.status,
        position: entry.position,
        startedAt: entry.startedAt,
        completedAt: entry.completedAt,
        createdAt: entry.createdAt,
        updatedAt: entry.updatedAt,
      }))

      transmit.broadcast(`releasing/queue/${warehouseId}`, broadcastQueue as any)
      logger.info('Broadcasted queue update for warehouse %s via Transmit', warehouseId)
    } catch (err) {
      logger.error('Failed to broadcast queue update for warehouse %s', warehouseId, err)
    }
  }
}
