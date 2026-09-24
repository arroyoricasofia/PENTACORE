import db from '@adonisjs/lucid/services/db'
import logger from '@adonisjs/core/services/logger'
import app from '@adonisjs/core/services/app'
import { DateTime } from 'luxon'
import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import User from '#models/user'
import Variation from '#models/variation'
import Warehouse from '#models/warehouse'
import WarehouseStock from '#models/warehouse_stock'
import {
  CustomerOrderStatus,
  InventoryOrderStatus,
  InventoryOrderType,
  ReceivingStatus,
  StockMovementReference,
  StockMovementTransaction,
  SupplyType,
  PaymentApprovalStatus,
  PaymentApprovalType,
  PaymentChannel,
  PaymentDestination,
  CustomerOrderReleaseStatus,
  InventoryReportTime,
  DeliveryMethod,
  PurchaseOrderType,
  PurchaseRequisitionStatus,
} from '@pentacore/models'
import {
  randFloat,
  randInt,
  samplePoisson,
  sampleNegBinom,
  bulkInsert,
  constructionSeasonality,
  type SkuParams,
  type PendingPO,
  type HolidayEntry,
} from '#database/seeders_logic/sales_data_seeder'

export default class DevCatchupSeederService {
  private static isRunning = false

  static async catchUpIfNeeded(): Promise<void> {
    if (this.isRunning) return
    this.isRunning = true

    try {
      // Find latest date in inventory_snapshots and customer_orders
      const latestSnapshotRow = await db
        .from('inventory_snapshots')
        .max('snapshot_date as max_date')
        .first()

      const latestOrderRow = await db.from('customer_orders').max('created_at as max_date').first()

      const nowManila = DateTime.now().setZone('Asia/Manila').startOf('day')

      let latestDate: DateTime | null = null
      if (latestSnapshotRow?.max_date) {
        latestDate = DateTime.fromJSDate(new Date(latestSnapshotRow.max_date), {
          zone: 'Asia/Manila',
        }).startOf('day')
      }
      if (latestOrderRow?.max_date) {
        const orderDate = DateTime.fromJSDate(new Date(latestOrderRow.max_date), {
          zone: 'Asia/Manila',
        }).startOf('day')
        if (!latestDate || orderDate > latestDate) {
          latestDate = orderDate
        }
      }

      if (!latestDate) {
        logger.info(
          'DevCatchupSeeder: No existing snapshot or order data found — skipping catchup.'
        )
        return
      }

      const diffDays = Math.floor(nowManila.diff(latestDate, 'days').days)
      if (diffDays <= 0) {
        logger.info(
          `DevCatchupSeeder: Database is up to date (latest: ${latestDate.toISODate()}) — no catchup required.`
        )
        return
      }

      logger.info(
        `DevCatchupSeeder: Detected ${diffDays}-day gap (${latestDate.toISODate()} → ${nowManila.toISODate()}). Simulating missing days…`
      )

      await this.simulateGap(latestDate.plus({ days: 1 }), nowManila)
      logger.info(
        `DevCatchupSeeder: Successfully caught up ${diffDays} days to ${nowManila.toISODate()}.`
      )
    } catch (error) {
      logger.error({ err: error }, 'DevCatchupSeeder: Failed to perform automatic catchup.')
    } finally {
      this.isRunning = false
    }
  }

  private static async simulateGap(startDate: DateTime, endDate: DateTime): Promise<void> {
    const customers = await User.query().where('user_type', 'customer')
    const variations = await Variation.query().whereNull('deleted_at').where('for_review', false)
    const warehouses = await Warehouse.query().where('is_active', true).orderBy('id', 'asc')

    if (customers.length === 0 || variations.length === 0 || warehouses.length === 0) {
      logger.warn('DevCatchupSeeder: Missing base catalog/users/warehouses — skipping gap.')
      return
    }

    const systemUser = await User.query()
      .whereNot('user_type', 'customer')
      .orderBy('created_at', 'asc')
      .first()

    if (!systemUser) {
      logger.warn('DevCatchupSeeder: No system user found — skipping gap.')
      return
    }

    // Load warehouse prices
    const wpRows = await db.from('warehouse_prices').select('variation_id', 'warehouse_id', 'price')
    const warehousePriceMap = new Map<string, number>()
    for (const r of wpRows) {
      warehousePriceMap.set(`${r.variation_id}|${r.warehouse_id}`, Number(r.price))
    }

    // Load holidays lookup
    const holidaysPath = app.makePath('database/data/holidays.json')
    const holidayMap = new Map<string, boolean>()
    try {
      const raw: HolidayEntry[] = JSON.parse(readFileSync(holidaysPath, 'utf-8'))
      for (const h of raw) {
        holidayMap.set(h.date, h.isMajor)
      }
    } catch {
      // Proceed without holidays if file not readable
    }

    // Load supplier stock prices
    const supplierStockRows = await db
      .from('supplier_stocks')
      .where('status', 'ACTIVE')
      .select('variation_id', 'supplier_id', 'price')

    // Current on-hand stocks
    const currentStocks = await WarehouseStock.all()
    const onHand = new Map<string, number>()
    const warehouseStockState = new Map<
      string,
      { good: number; wsId: number; criticalLevel: number; lowStockLevel: number }
    >()

    for (const ws of currentStocks) {
      const key = `${ws.variationId}|${ws.warehouseId}`
      onHand.set(key, ws.good)
      warehouseStockState.set(key, {
        good: ws.good,
        wsId: ws.id,
        criticalLevel: Number(ws.criticalLevel ?? 10),
        lowStockLevel: Number(ws.lowStockLevel ?? 25),
      })
    }

    // Max tracking ID counter
    const maxTrackingRow = await db
      .from('customer_orders')
      .max('tracking_id_number as max_tracking')
      .first()
    let trackingIdCounter = Number(maxTrackingRow?.max_tracking ?? 100000) + 1

    const maxReleaseRow = await db.from('release_forms').max('release_number as max_rel').first()
    let releaseFormCounter = Number(maxReleaseRow?.max_rel ?? 0) + 1

    // Build SkuParams
    const primaryWarehouseId = warehouses[0].id
    const warehouseWeight = (wId: string) => (wId === primaryWarehouseId ? 1.0 : 0.75)

    const skuParams: SkuParams[] = variations.map((v) => {
      const srp = Number(v.srp) || Number(v.price) || 1000
      // Fast moving: high-volume edgebands (srp <= 30) + popular standard boards (srp <= 1200)
      const isFastMoving = srp <= 30 || (srp <= 1200 && v.id % 2 === 0)
      const muRaw = isFastMoving ? randFloat(15, 45) : randFloat(2, 8)

      const warehouseDailyMeans = new Map<string, number>()
      for (const wh of warehouses) {
        warehouseDailyMeans.set(wh.id, (muRaw * warehouseWeight(wh.id)) / 7)
      }

      return {
        variationId: v.id,
        srp,
        isFastMoving,
        eta: randFloat(1.2, 2.5),
        r: randFloat(0.5, 2.0),
        warehouseDailyMeans,
      }
    })

    const buyingPriceRows = await db
      .from('variations')
      .whereIn(
        'id',
        skuParams.map((s) => s.variationId)
      )
      .select('id', 'buying_price')
    const buyingPriceByVariation = new Map<number, number | null>(
      buyingPriceRows.map((row) => [
        row.id,
        row.buying_price === null ? null : Number(row.buying_price),
      ])
    )

    // Buffers for new simulated data
    const customerOrderRows: object[] = []
    const customerOrderItemRows: object[] = []
    const orderStatusHistoryRows: object[] = []
    const paymentApprovalRows: object[] = []
    const paymentApprovalHistoryRows: object[] = []
    const releaseFormRows: object[] = []
    const warehouseReleaseQueueRows: object[] = []
    const inventoryOrderRows: object[] = []
    const inventoryOrderItemRows: object[] = []
    const inventoryOrderStaffRows: object[] = []
    const purchaseRequisitionRows: object[] = []
    const purchaseRequisitionItemRows: object[] = []
    const purchaseOrderRows: object[] = []
    const stockMovementRows: object[] = []
    const snapshotRows: object[] = []
    const snapshotItemRows: object[] = []

    const pendingPOs: PendingPO[] = []
    const totalDays = Math.floor(endDate.diff(startDate, 'days').days) + 1

    for (let d = 0; d < totalDays; d++) {
      const currentDate = startDate.plus({ days: d })
      const isoDate = currentDate.toISODate()!
      const weekOfYear = currentDate.weekNumber
      const isMonday = currentDate.weekday === 1

      let Ht = 1.0
      if (holidayMap.has(isoDate)) {
        Ht = holidayMap.get(isoDate) ? 0.7 : 0.85
      }
      const St = constructionSeasonality(weekOfYear)

      // Deliver any arriving POs
      const arriving = pendingPOs.filter((p) => p.deliveryDate === isoDate)
      for (const po of arriving) {
        const key = `${po.variationId}|${po.warehouseId}`
        const prevQty = onHand.get(key) ?? 0
        const newQty = prevQty + po.quantity
        onHand.set(key, newQty)

        const wsEntry = warehouseStockState.get(key)
        if (wsEntry) wsEntry.good = newQty

        stockMovementRows.push({
          variation_id: po.variationId,
          warehouse_id: po.warehouseId,
          supply: SupplyType.GOOD,
          transaction_type: StockMovementTransaction.INVENTORY_RECEIPT,
          quantity: po.quantity,
          previous_quantity: prevQty,
          new_quantity: newQty,
          reference_type: StockMovementReference.INVENTORY_ORDER,
          reference_id: po.inventoryOrderId,
          created_at: currentDate.set({ hour: 10 }).toJSDate(),
        })
      }
      for (let i = pendingPOs.length - 1; i >= 0; i--) {
        if (pendingPOs[i].deliveryDate === isoDate) pendingPOs.splice(i, 1)
      }

      // Simulate customer orders (5–7 orders per warehouse per day)
      for (const wh of warehouses) {
        const numOrdersToday = randInt(5, 7)
        for (let o = 0; o < numOrdersToday; o++) {
          const customer = customers[Math.floor(Math.random() * customers.length)]

          // Determine which SKUs to include in today's order (2–6 line items)
          // 75% bias towards fast-moving SKUs for realistic sales turnover
          const fastMovingSkus = skuParams.filter((s) => s.isFastMoving)
          const slowMovingSkus = skuParams.filter((s) => !s.isFastMoving)
          const numItems = randInt(2, 6)
          const lineItems: SkuParams[] = []
          const selectedVariationIds = new Set<number>()

          for (let i = 0; i < numItems; i++) {
            const preferFast = Math.random() < 0.75
            const pool =
              preferFast && fastMovingSkus.length > 0
                ? fastMovingSkus
                : slowMovingSkus.length > 0
                  ? slowMovingSkus
                  : skuParams
            const candidate = pool[Math.floor(Math.random() * pool.length)]
            if (candidate && !selectedVariationIds.has(candidate.variationId)) {
              selectedVariationIds.add(candidate.variationId)
              lineItems.push(candidate)
            }
          }
          if (lineItems.length === 0) continue

          const orderId = randomUUID()
          const trackingId = trackingIdCounter++
          const orderCreatedAt = currentDate
            .set({ hour: randInt(8, 17), minute: randInt(0, 59), second: randInt(0, 59) })
            .toJSDate()

          let orderSubtotal = 0
          let orderDiscountTotal = 0
          const orderItemsForThisOrder: {
            variationId: number
            quantity: number
            unitPrice: number
            totalAmount: number
            discountTotal: number
          }[] = []

          for (const sku of lineItems) {
            const key = `${sku.variationId}|${wh.id}`
            const muBase = sku.warehouseDailyMeans.get(wh.id) ?? 0
            const muDaily = muBase * St * Ht

            const isContractorSurge =
              (weekOfYear >= 6 && weekOfYear <= 17 && Math.random() < 0.12) || Math.random() < 0.05
            const effectiveMu = isContractorSurge ? muDaily * randFloat(2.5, 4.5) : muDaily

            const demand = sku.isFastMoving
              ? samplePoisson(effectiveMu)
              : sampleNegBinom(effectiveMu, sku.r)
            if (demand <= 0) continue

            const available = onHand.get(key) ?? 0
            const sales = Math.min(available, demand)
            if (sales <= 0) continue

            const newQty = available - sales
            onHand.set(key, newQty)

            const wsEntry = warehouseStockState.get(key)
            if (wsEntry) wsEntry.good = newQty

            const whPrice = warehousePriceMap.get(`${sku.variationId}|${wh.id}`) ?? 0
            const unitPrice = whPrice
            const itemSubtotal = Number.parseFloat((unitPrice * sales).toFixed(2))
            const itemDiscountTotal = 0

            orderSubtotal += itemSubtotal
            orderDiscountTotal += itemDiscountTotal

            orderItemsForThisOrder.push({
              variationId: sku.variationId,
              quantity: sales,
              unitPrice,
              totalAmount: itemSubtotal,
              discountTotal: itemDiscountTotal,
            })

            stockMovementRows.push({
              variation_id: sku.variationId,
              warehouse_id: wh.id,
              supply: SupplyType.GOOD,
              transaction_type: StockMovementTransaction.SALE,
              quantity: sales,
              previous_quantity: available,
              new_quantity: newQty,
              reference_type: StockMovementReference.SalesOrder,
              reference_id: orderId,
              created_at: orderCreatedAt,
            })
          }

          if (orderItemsForThisOrder.length === 0) continue

          const shippingAmount = 0
          const totalAmount = Number.parseFloat((orderSubtotal + shippingAmount).toFixed(2))

          customerOrderRows.push({
            id: orderId,
            tracking_id_number: trackingId,
            user_id: customer.id,
            customer_email: null,
            customer_phone: null,
            shipping_address: null,
            billing_address: null,
            warehouse_id: wh.id,
            total_amount: totalAmount,
            subtotal: orderSubtotal.toFixed(2),
            discount_total: orderDiscountTotal.toFixed(2),
            shipping_amount: shippingAmount,
            vat_amount: 0,
            is_payment_approved: true,
            is_direct_checkout: false,
            shipping_method: DeliveryMethod.PICKUP,
            latest_status: CustomerOrderStatus.COMPLETED,
            agent_id: null,
            customer_coupon_id: null,
            coupon_code: null,
            created_at: orderCreatedAt,
            updated_at: orderCreatedAt,
          })

          for (const item of orderItemsForThisOrder) {
            customerOrderItemRows.push({
              order_id: orderId,
              variation_id: item.variationId,
              supply: SupplyType.GOOD,
              quantity: item.quantity,
              released_quantity: item.quantity,
              allocated_quantity: item.quantity,
              unit_price: item.unitPrice.toFixed(2),
              subtotal: item.totalAmount.toFixed(2),
              discount_total: item.discountTotal.toFixed(2),
              total_amount: item.totalAmount.toFixed(2),
              unit_cost: buyingPriceByVariation.get(item.variationId) ?? null,
              cost_source:
                buyingPriceByVariation.get(item.variationId) !== null ? 'variation_avg' : null,
              cost_source_id: null,
              created_at: orderCreatedAt,
              updated_at: orderCreatedAt,
            })
          }

          const pendingAt = orderCreatedAt
          const approvedAt = new Date(orderCreatedAt.getTime() + 5 * 60 * 1000)
          const completedAt = new Date(orderCreatedAt.getTime() + 60 * 60 * 1000)

          orderStatusHistoryRows.push(
            {
              order_id: orderId,
              status: CustomerOrderStatus.PENDING,
              created_at: pendingAt,
            },
            {
              order_id: orderId,
              status: CustomerOrderStatus.PENDING_PAYMENT,
              created_at: approvedAt,
            },
            {
              order_id: orderId,
              status: CustomerOrderStatus.COMPLETED,
              created_at: completedAt,
            }
          )

          const approvalId = randomUUID()
          paymentApprovalRows.push({
            id: approvalId,
            target_type: PaymentApprovalType.CUSTOMER_ORDER_PAYMENT,
            target_id: orderId,
            status: PaymentApprovalStatus.APPROVED,
            channel: PaymentChannel.DIRECT_BANK,
            destination: PaymentDestination.BPI,
            requested_by_user_id: customer.id,
            amount: totalAmount,
            payment_method: 'cash',
            source: null,
            xendit_payment_id: null,
            xendit_reference_id: null,
            created_at: pendingAt,
            updated_at: approvedAt,
          })

          paymentApprovalHistoryRows.push({
            approval_id: approvalId,
            status: PaymentApprovalStatus.APPROVED,
            decided_by_user_id: systemUser.id,
            decided_at: approvedAt,
            decision_note: null,
            proof_url: null,
            created_at: approvedAt,
          })

          const releaseFormId = randomUUID()
          const releaseName = `RF-${String(releaseFormCounter).padStart(6, '0')}`
          releaseFormCounter++

          releaseFormRows.push({
            id: releaseFormId,
            order_id: orderId,
            status: CustomerOrderReleaseStatus.COMPLETED,
            release_number: releaseFormCounter - 1,
            release_name: releaseName,
            warehouse_id: wh.id,
            released_by: systemUser.id,
            checked_by: systemUser.id,
            notes: null,
            created_at: completedAt,
          })

          warehouseReleaseQueueRows.push({
            warehouse_id: wh.id,
            customer_order_tracking_id: trackingId,
            position: trackingId,
            status: 'completed',
            started_at: approvedAt,
            completed_at: completedAt,
            created_at: orderCreatedAt,
            updated_at: completedAt,
          })
        }
      }

      // 5:00 PM Closing Inventory Snapshot for today
      const snapshotTime = currentDate.set({ hour: 17 })
      for (const wh of warehouses) {
        const snapshotId = Date.now() * 1000 + d * warehouses.length + warehouses.indexOf(wh)

        snapshotRows.push({
          warehouse_id: wh.id,
          snapshot_date: snapshotTime.toJSDate(),
          time: InventoryReportTime.CLOSING,
          created_at: snapshotTime.toJSDate(),
          updated_at: snapshotTime.toJSDate(),
        })

        for (const sku of skuParams) {
          const key = `${sku.variationId}|${wh.id}`
          const goodQty = onHand.get(key) ?? 0
          const wsEntry = warehouseStockState.get(key)

          snapshotItemRows.push({
            snapshot_id: snapshotId,
            variation_id: sku.variationId,
            good: goodQty,
            semi_damaged: 0,
            damaged: 0,
            reserved: 0,
            critical_level: wsEntry?.criticalLevel ?? 10,
            low_stock_level: wsEntry?.lowStockLevel ?? 25,
            is_active: true,
            created_at: snapshotTime.toJSDate(),
          })
        }
      }

      // Monday reorders
      if (isMonday) {
        for (const sku of skuParams) {
          for (const wh of warehouses) {
            const key = `${sku.variationId}|${wh.id}`
            const muBase = sku.warehouseDailyMeans.get(wh.id) ?? 0

            const pendingQty = pendingPOs
              .filter((po) => po.variationId === sku.variationId && po.warehouseId === wh.id)
              .reduce((sum, po) => sum + po.quantity, 0)

            const ip = (onHand.get(key) ?? 0) + pendingQty
            const weeklyDemand = muBase * 7
            const reorderPoint = Math.max(15, Math.ceil(weeklyDemand * 1.9))
            const orderUpTo = Math.max(35, Math.ceil(weeklyDemand * 3.6))

            if (ip >= reorderPoint) continue
            const orderQty = orderUpTo - ip
            if (orderQty <= 0) continue

            const eligibleSuppliers = supplierStockRows
              .filter((r: any) => r.variation_id === sku.variationId)
              .map((r: any) => ({
                supplierId: r.supplier_id as string,
                price: Number(r.price),
              }))
            if (eligibleSuppliers.length === 0) continue

            const chosenSupplier =
              eligibleSuppliers[Math.floor(Math.random() * eligibleSuppliers.length)]
            const isDisrupted =
              (weekOfYear >= 6 && weekOfYear <= 17 && Math.random() < 0.18) || Math.random() < 0.15
            const deliveryWeeks = isDisrupted ? randInt(5, 7) : randInt(2, 3)
            const deliveryDate = currentDate.plus({ weeks: deliveryWeeks })
            const isArrivingAfterSimEnd = deliveryDate > endDate.plus({ days: 1 })

            const inventoryOrderId = randomUUID()
            const requisitionId = randomUUID()
            const pallets = Math.max(1, Math.ceil(orderQty / 50))
            const totalAmount = orderQty * chosenSupplier.price

            if (!isArrivingAfterSimEnd) {
              inventoryOrderRows.push({
                id: inventoryOrderId,
                name: `PO-${inventoryOrderId.slice(0, 8).toUpperCase()}`,
                type: InventoryOrderType.PURCHASE,
                status: InventoryOrderStatus.COMPLETED,
                expected_delivery_date: deliveryDate.toJSDate(),
                completed_at: deliveryDate.set({ hour: 10 }).toJSDate(),
                received_at: deliveryDate.set({ hour: 10 }).toJSDate(),
                warehouse_id: wh.id,
                note: null,
                created_by: systemUser.id,
                verified_by: systemUser.id,
                receiving_status: ReceivingStatus.FULL,
                expected_pallets: pallets,
                expected_containers: null,
                received_pallets: pallets,
                created_at: currentDate.set({ hour: 8 }).toJSDate(),
                updated_at: deliveryDate.set({ hour: 10 }).toJSDate(),
              })

              inventoryOrderItemRows.push({
                inventory_order_id: inventoryOrderId,
                variation_id: sku.variationId,
                supply: SupplyType.GOOD,
                expected_amount: orderQty,
                received: orderQty,
                received_damaged: 0,
                received_semi_damaged: 0,
                created_at: currentDate.set({ hour: 8 }).toJSDate(),
                updated_at: deliveryDate.set({ hour: 10 }).toJSDate(),
              })

              inventoryOrderStaffRows.push({
                inventory_order_id: inventoryOrderId,
                user_id: systemUser.id,
                created_at: currentDate.set({ hour: 8 }).toJSDate(),
              })

              purchaseRequisitionRows.push({
                id: requisitionId,
                name: `PR-${inventoryOrderId.slice(0, 8).toUpperCase()}`,
                warehouse_id: wh.id,
                created_by: systemUser.id,
                note: null,
                status: PurchaseRequisitionStatus.COMPLETED,
                supplier_id: chosenSupplier.supplierId,
                type: PurchaseOrderType.GENERAL_PURCHASE,
                pallets,
                total_amount: totalAmount,
                expected_delivery_date: deliveryDate.toJSDate(),
                created_at: currentDate.set({ hour: 8 }).toJSDate(),
                updated_at: currentDate.set({ hour: 8 }).toJSDate(),
              })

              purchaseRequisitionItemRows.push({
                purchase_requisition_id: requisitionId,
                variation_id: sku.variationId,
                amount: orderQty,
                price: chosenSupplier.price,
              })

              purchaseOrderRows.push({
                inventory_order_id: inventoryOrderId,
                purchase_requisition_id: requisitionId,
                supplier_id: chosenSupplier.supplierId,
                type: PurchaseOrderType.GENERAL_PURCHASE,
                pallets,
                created_at: currentDate.set({ hour: 8 }).toJSDate(),
                updated_at: currentDate.set({ hour: 8 }).toJSDate(),
              })

              pendingPOs.push({
                inventoryOrderId,
                deliveryDate: deliveryDate.toISODate()!,
                variationId: sku.variationId,
                warehouseId: wh.id,
                supplierId: chosenSupplier.supplierId,
                quantity: orderQty,
                unitPrice: chosenSupplier.price,
              })
            }
          }
        }
      }
    }

    // Insert new records
    if (customerOrderRows.length > 0) {
      await bulkInsert('customer_orders', customerOrderRows)
      await bulkInsert('customer_order_items', customerOrderItemRows)
      await bulkInsert('order_status_histories', orderStatusHistoryRows)
      await bulkInsert('payment_approvals', paymentApprovalRows)
      await bulkInsert('payment_approval_histories', paymentApprovalHistoryRows)
      await bulkInsert('release_forms', releaseFormRows)
      await bulkInsert('warehouse_release_queues', warehouseReleaseQueueRows)
    }

    if (inventoryOrderRows.length > 0) {
      await bulkInsert('inventory_orders', inventoryOrderRows)
      await bulkInsert('inventory_order_items', inventoryOrderItemRows)
      await bulkInsert('inventory_order_staff', inventoryOrderStaffRows)
      await bulkInsert('purchase_requisitions', purchaseRequisitionRows)
      await bulkInsert('purchase_requisition_items', purchaseRequisitionItemRows)
      await bulkInsert('purchase_orders', purchaseOrderRows)
    }

    if (stockMovementRows.length > 0) {
      await bulkInsert('stock_movements', stockMovementRows)
    }

    // Insert snapshots
    if (snapshotRows.length > 0) {
      const insertedSnapshots: { id: number }[] = []
      const chunkSize = 100
      for (let i = 0; i < snapshotRows.length; i += chunkSize) {
        const chunk = snapshotRows.slice(i, i + chunkSize)
        const res = await db.table('inventory_snapshots').insert(chunk).returning(['id'])
        insertedSnapshots.push(...(res as { id: number }[]))
      }

      const itemsPerSnapshot = skuParams.length
      const correctedItems: object[] = []

      for (const [si, insertedSnapshot] of insertedSnapshots.entries()) {
        const snapId = insertedSnapshot.id
        const base = si * itemsPerSnapshot
        for (let j = 0; j < itemsPerSnapshot; j++) {
          const item = snapshotItemRows[base + j] as any
          if (!item) continue
          correctedItems.push({
            ...item,
            snapshot_id: snapId,
          })
        }
      }

      if (correctedItems.length > 0) {
        await bulkInsert('inventory_snapshot_items', correctedItems)
      }
    }

    // Update warehouse_stocks to latest simulated state
    for (const ws of currentStocks) {
      const key = `${ws.variationId}|${ws.warehouseId}`
      const finalGood = onHand.get(key) ?? ws.good
      await db
        .from('warehouse_stocks')
        .where('id', ws.id)
        .update({ good: finalGood, updated_at: new Date() })
    }
  }
}
