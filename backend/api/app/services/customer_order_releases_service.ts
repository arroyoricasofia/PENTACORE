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
  CustomerOrderReleaseStatus,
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

export class CustomerOrderReleasesService {
  async index(request: CustomerOrderReleaseIndex) {
    logger.info('Requesting to CustomerOrderReleasesService', request)

    const query = CustomerOrder.query()
      .orderByRaw(
        `
        CASE (
          SELECT status
          FROM order_status_histories
          WHERE order_status_histories.order_id = customer_orders.id
          ORDER BY created_at DESC
          LIMIT 1
        )
          WHEN '${CustomerOrderStatus.FOR_PICKUP}' THEN 1
          WHEN '${CustomerOrderStatus.FOR_DELIVERY}' THEN 1
          WHEN '${CustomerOrderStatus.IN_TRANSIT}' THEN 2
          WHEN '${CustomerOrderStatus.DELIVERED}' THEN 3
          WHEN '${CustomerOrderStatus.COMPLETED}' THEN 5
          ELSE 4
        END ASC
      `
      )
      .orderBy('created_at', 'desc')

    if (request.warehouseId) {
      query.where('warehouse_id', request.warehouseId)
    }

    if (request.query) {
      query.where((builder: any) => {
        builder
          .whereILike('id', `%${request.query}%`)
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

    return await db.transaction(async (trx) => {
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
      releaseForm.status = CustomerOrderReleaseStatus.PENDING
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
  }

  async getOrderReleases(orderId: string) {
    logger.info(`Fetching customer order and its release forms for order ID: ${orderId}`)
    const order = await CustomerOrder.query()
      .where('id', orderId)
      .preload('items', (itemsQuery) => {
        itemsQuery.select(['variationId', 'supply', 'quantity', 'released_quantity'])
        itemsQuery.preload('variation', (variationQuery) => {
          variationQuery.select()
        })
      })
      .preload('statusHistory')
      .preload('warehouse')
      .preload('releaseForms', (releaseQuery) => {
        releaseQuery.preload('items')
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

    await WarehouseReleaseQueue.create({
      warehouseId: warehouseId,
      customerOrderTrackingId: orderNumber,
      status: WarehouseReleaseQueueStatus.WAITING,
    })
  }

  async beginProcessing(queueId: number) {
    logger.info('cancelling queue for %d', queueId)

    const queue = await WarehouseReleaseQueue.findOrFail(queueId)

    queue.status = WarehouseReleaseQueueStatus.PROCESSING
    queue.startedAt = DateTime.now()
    await queue.save()
    logger.info('successfully started processing for queue %d', queueId)
  }

  async cancelProcessing(queueId: number) {
    logger.info('cancelling queue for %d', queueId)

    const queue = await WarehouseReleaseQueue.findOrFail(queueId)

    queue.status = WarehouseReleaseQueueStatus.WAITING
    await queue.save()
    logger.info('successfully skipped queue for %d', queueId)
  }

  async cancelQueue(queueId: number) {
    logger.info('cancelling queue for %d', queueId)

    const queue = await WarehouseReleaseQueue.findOrFail(queueId)

    queue.status = WarehouseReleaseQueueStatus.SKIPPED
    logger.info('successfully skipped queue for %d', queueId)
  }

  async getQueue(warehouseId: string): Promise<WarehouseReleaseQueueDto[]> {
    logger.info('Retrieving warehouse queue for %s', warehouseId)

    const queue = await WarehouseReleaseQueue.query()
      .where('warehouse_id', warehouseId)
      .andWhereIn('status', [
        WarehouseReleaseQueueStatus.WAITING,
        WarehouseReleaseQueueStatus.PROCESSING,
      ])
      .orderBy('position', 'asc')

    logger.info('Successfully retrieved warehouse queue for %s', warehouseId)
    return queue.map((entry) => ({
      id: entry.id,
      warehouseId: entry.warehouseId,
      customerOrderTrackingId: entry.customerOrderTrackingId,
      status: entry.status as WarehouseReleaseQueueStatus,
      position: entry.position,
      startedAt: entry.startedAt?.toISO() ?? null,
      completedAt: entry.completedAt?.toISO() ?? null,
      createdAt: entry.createdAt?.toISO() ?? '',
      updatedAt: entry.updatedAt?.toISO() ?? '',
    }))
  }
}
