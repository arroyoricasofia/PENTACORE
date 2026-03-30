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
  type WarehouseReleaseQueueDto,
} from '@pentacore/models'
import WarehouseReleaseQueue from '#models/warehouse_release_queue'
import WarehouseStock from '#models/warehouse_stock'
import ReleaseForm from '#models/release_form'
import ReleaseItem from '#models/release_item'
import OrderStatusHistory from '#models/order_status_history'
import db from '@adonisjs/lucid/services/db'
import { Exception } from '@adonisjs/core/exceptions'
import { DateTime } from 'luxon'
import puppeteer from 'puppeteer'
import { generateReleaseFormHtml } from '#services/release_form_template'
import transmit from '@adonisjs/transmit/services/main'

export class CustomerOrderReleasesService {
  async index(request: CustomerOrderReleaseIndex) {
    logger.info('Requesting to CustomerOrderReleasesService', request)

    const query = CustomerOrder.query()
      .preload('customer')
      .preload('statusHistory')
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

      // For the remaining list, prioritize "Actionable" statuses first
      query.orderByRaw(`
        CASE
          WHEN (
            SELECT status FROM order_status_histories
            WHERE order_status_histories.order_id = customer_orders.id
            ORDER BY created_at DESC LIMIT 1
          ) IN ('for pickup', 'for delivery') THEN 1
          ELSE 2
        END ASC
      `)
    } else {
      // If no warehouse selected, we still prioritize items that are in ANY queue
      // then actionable statuses, then the rest.
      query.orderByRaw(
        `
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
          WHEN (
            SELECT status FROM order_status_histories
            WHERE order_status_histories.order_id = customer_orders.id
            ORDER BY created_at DESC LIMIT 1
          ) IN ('for pickup', 'for delivery') THEN 3
          ELSE 4
        END ASC
      `
      )
    }

    query.orderBy('created_at', 'desc').whereRaw(
      `(
          SELECT status
          FROM order_status_histories
          WHERE order_status_histories.order_id = customer_orders.id
          ORDER BY created_at DESC
          LIMIT 1
        ) NOT IN (?, ?)`,
      [CustomerOrderStatus.PENDING, CustomerOrderStatus.PENDING_PAYMENT]
    )

    if (request.query) {
      query.where((builder: any) => {
        builder
          .whereRaw('customer_orders.id::text ILIKE ?', [`%${request.query}%`])
          .orWhereILike('customer_email', `%${request.query}%`)
          .orWhereILike('customer_phone', `%${request.query}%`)
          .orWhereHas('releaseForms', (releaseQuery: any) => {
            // Search through related release forms
            releaseQuery.whereILike('release_number', `%${request.query}%`)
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
      const placeholders = request.status.map(() => '?').join(', ')
      query.whereRaw(
        `(
          SELECT status
          FROM order_status_histories
          WHERE order_status_histories.order_id = customer_orders.id
          ORDER BY created_at DESC
          LIMIT 1
        ) IN (${placeholders})`,
        request.status
      )
    }

    logger.info('Successfully fetched customer orders for releases, applying pagination')
    const paginated = await query.paginate(request.page, request.pageSize)
    return paginated.toJSON()
  }

  async createReleaseForm(request: CreateCustomerOrderReleaseRequest, userId: string) {
    logger.info('Requesting to CustomerOrderReleasesService', request)

    const order = await CustomerOrder.query()
      .where('id', request.customerOrderId)
      .preload('items')
      .firstOrFail()

    if (order.warehouseId !== null && order.warehouseId !== request.warehouseId) {
      logger.warn('Order ID does not match the provided warehouse ID', {
        orderId: request.customerOrderId,
        warehouseId: request.warehouseId,
      })
      throw new Exception('Order ID does not match the provided warehouse ID')
    }

    const requestedItemIds = Object.keys(request.items).map(Number)
    const orderItemsToRelease = order.items.filter((i) => requestedItemIds.includes(i.id))
    const variationIds = orderItemsToRelease
      .map((i) => i.variationId)
      .filter((id): id is number => id !== null)

    const stocks = await WarehouseStock.query()
      .where('warehouse_id', request.warehouseId)
      .whereIn('variation_id', variationIds)

    const result = await db.transaction(async (trx) => {
      logger.info('Starting transaction for creating release form for order ID: %s', order.id)

      const maxReleaseForm = await ReleaseForm.query({ client: trx })
        .orderBy('release_number', 'desc')
        .first()

      const releaseNumber = maxReleaseForm ? maxReleaseForm.releaseNumber + 1 : 1

      const releaseForm = new ReleaseForm()
      releaseForm.orderId = order.id
      releaseForm.warehouseId = request.warehouseId
      releaseForm.releaseNumber = releaseNumber
      releaseForm.releasedBy = userId
      releaseForm.checkedBy = request.checkedBy
      releaseForm.images = request.images ?? null
      releaseForm.useTransaction(trx)

      await releaseForm.save()
      logger.info('Created release form %s (#%d)', releaseForm.id, releaseNumber)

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

        orderItem.releasedQuantity += releaseQty
        orderItem.useTransaction(trx)
        await orderItem.save()

        const stock = stocks.find((s) => s.variationId === orderItem.variationId)
        if (!stock) {
          throw new Exception(
            `Stock not found for Variation ID ${orderItem.variationId} in Warehouse ${request.warehouseId}`
          )
        }

        stock.useTransaction(trx)

        if (orderItem.supply === SupplyType.GOOD) {
          stock.reserved -= releaseQty
        } else if (orderItem.supply === SupplyType.SEMI_DAMAGED) {
          stock.semiDamaged -= releaseQty
        } else if (orderItem.supply === SupplyType.DAMAGED) {
          stock.damaged -= releaseQty
        }

        await stock.save()

        const formItem = new ReleaseItem()
        formItem.releaseFormId = releaseForm.id
        formItem.orderItemId = orderItem.id
        formItem.quantity = releaseQty
        formItem.useTransaction(trx)
        await formItem.save()

        logger.info(
          'Added %d quantity of item %d to release form %s and updated stock %d',
          releaseQty,
          itemId,
          releaseForm.id,
          stock.id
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

      logger.info('Transaction successful, release form %s creation completed', releaseForm.id)
      return releaseForm
    })

    // Broadcast update AFTER transaction is committed
    if (request.warehouseId) {
      this.broadcastQueueUpdate(request.warehouseId)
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
          variationQuery.preload('product')
        })
      })
      .preload('statusHistory')
      .preload('warehouse')
      .preload('queue')
      .preload('releaseForms', (releaseQuery) => {
        releaseQuery
          .preload('releaser')
          .preload('items', (itemQuery) => {
            itemQuery.preload('orderItem', (orderItemQuery) => {
              orderItemQuery.preload('variation', (variationQuery) => {
                variationQuery.preload('product')
              })
            })
          })
          .orderBy('created_at', 'desc')
      })
      .firstOrFail()

    logger.info(`Successfully fetched release details for order ID: ${orderId}`)
    return order.toJSON()
  }

  async downloadReleaseForm(releaseId: string) {
    logger.info('Downloading release form for release ID: %s', releaseId)
    const releaseForm = await ReleaseForm.query()
      .where('id', releaseId)
      .preload('customerOrder', (orderQuery) => {
        orderQuery.preload('customer', (customerQuery) => {
          customerQuery.preload('customerProfile')
        })
        orderQuery.preload('items', (itemsQuery) => {
          itemsQuery.select(['variationId', 'supply', 'quantity', 'released_quantity'])
          itemsQuery.preload('variation', (variationQuery) => {
            variationQuery.select(['name'])
          })
        })
        orderQuery.preload('warehouse')
      })
      .preload('releaser')
      .preload('checker')
      .preload('items', (itemsQuery) => {
        itemsQuery.preload('orderItem', (orderItemQuery) => {
          orderItemQuery.preload('variation', (variationQuery) => {
            variationQuery.select(['name'])
          })
        })
      })
      .firstOrFail()

    const htmlContent = generateReleaseFormHtml(releaseForm)

    const browser = await puppeteer.launch({
      headless: true,
      channel: 'chrome',
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
    })

    try {
      const page = await browser.newPage()
      await page.setContent(htmlContent, { waitUntil: 'networkidle0' })

      const pdfBuffer = await page.pdf({
        format: 'A4',
        landscape: true,
        printBackground: true,
      })

      logger.info('Successfully generated PDF for release ID: %s', releaseId)
      return pdfBuffer
    } finally {
      await browser.close()
    }
  }

  async addToQueue(orderNumber: number, warehouseId: string) {
    logger.info('adding order %d to %s queue', orderNumber, warehouseId)

    const order = await CustomerOrder.query()
      .where('trackingIdNumber', orderNumber)
      .select('warehouse_id')
      .firstOrFail()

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

    await WarehouseReleaseQueue.create({
      warehouseId: warehouseId,
      customerOrderTrackingId: orderNumber,
      status: WarehouseReleaseQueueStatus.WAITING,
    })

    await this.broadcastQueueUpdate(warehouseId)
  }

  async beginProcessing(queueId: number) {
    logger.info('beginning processing for queue %d', queueId)

    const queue = await WarehouseReleaseQueue.findOrFail(queueId)

    queue.status = WarehouseReleaseQueueStatus.PROCESSING
    queue.startedAt = DateTime.now()
    await queue.save()
    logger.info('successfully started processing for queue %d', queueId)

    await this.broadcastQueueUpdate(queue.warehouseId)
  }

  async cancelProcessing(queueId: number) {
    logger.info('cancelling queue for %d', queueId)

    const queue = await WarehouseReleaseQueue.findOrFail(queueId)

    queue.status = WarehouseReleaseQueueStatus.WAITING
    await queue.save()
    logger.info('successfully cancelled processing for %d', queueId)

    await this.broadcastQueueUpdate(queue.warehouseId)
  }

  async cancelQueue(queueId: number) {
    logger.info('cancelling queue for %d', queueId)

    const queue = await WarehouseReleaseQueue.findOrFail(queueId)

    queue.status = WarehouseReleaseQueueStatus.SKIPPED
    await queue.save()
    logger.info('successfully cancelled queue for %d', queueId)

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
        entry.order?.trackingId ?? `PO-${String(entry.customerOrderTrackingId).padStart(6, '0')}`,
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
