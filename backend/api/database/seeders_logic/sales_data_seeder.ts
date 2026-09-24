import { BaseSeeder } from '@adonisjs/lucid/seeders'
import db from '@adonisjs/lucid/services/db'
import app from '@adonisjs/core/services/app'
import { DateTime } from 'luxon'
import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import User from '#models/user'
import Variation from '#models/variation'
import Warehouse from '#models/warehouse'
import Supplier from '#models/supplier'
import WarehouseStock from '#models/warehouse_stock'
import {
  CustomerOrderStatus,
  InventoryOrderStatus,
  InventoryOrderType,
  ReceivingStatus,
  StockMovementReference,
  StockMovementTransaction,
  SupplyType,
  CustomerProductDiscountStatus,
  PaymentApprovalStatus,
  PaymentApprovalType,
  PaymentChannel,
  PaymentDestination,
  CustomerOrderReleaseStatus,
  InventoryReportTime,
  StockSourceType,
  DeliveryMethod,
  PurchaseOrderType,
  PurchaseRequisitionStatus,
} from '@pentacore/models'

// ──────────────────────────────────────────────────────────────────────────────
// Types
// ──────────────────────────────────────────────────────────────────────────────

interface HolidayEntry {
  date: string
  name: string
  isMajor: boolean
}

interface SkuParams {
  variationId: number
  srp: number
  isFastMoving: boolean
  eta: number // price-elasticity index
  r: number // NB dispersion
  warehouseDailyMeans: Map<string, number> // warehouseId -> mu_base
}

interface PendingPO {
  inventoryOrderId: string
  deliveryDate: string // ISO date
  variationId: number
  warehouseId: string
  supplierId: string
  quantity: number
  unitPrice: number
}

interface DiscountMap {
  // "userId|variationId" -> adjustedPrice
  [key: string]: number
}

// ──────────────────────────────────────────────────────────────────────────────
// Helpers
// ──────────────────────────────────────────────────────────────────────────────

function randFloat(min: number, max: number): number {
  return min + Math.random() * (max - min)
}

function randInt(min: number, max: number): number {
  return Math.floor(randFloat(min, max + 1))
}

/** Poisson random variate (Knuth method, suitable for small lambda). */
function samplePoisson(lambda: number): number {
  if (lambda <= 0) return 0
  const L = Math.exp(-lambda)
  let k = 0
  let p = 1
  do {
    k++
    p *= Math.random()
  } while (p > L)
  return k - 1
}

/**
 * Gamma(shape, 1) variate using the Marsaglia-Tsang (2000) method.
 * Exact for all shape > 0 (not just integers).
 */
function sampleGamma(shape: number): number {
  if (shape < 1) {
    // Reduction: Gamma(shape) = Gamma(shape+1) * U^(1/shape)
    return sampleGamma(shape + 1) * Math.pow(Math.random() + 1e-300, 1 / shape)
  }
  const d = shape - 1 / 3
  const c = 1 / Math.sqrt(9 * d)
  while (true) {
    // Draw a standard normal via Box-Muller
    const u1 = Math.random() + 1e-300
    const u2 = Math.random()
    const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2)
    const v = Math.pow(1 + c * z, 3)
    if (v <= 0) continue
    const u = Math.random()
    // Squeeze acceptance test (Marsaglia-Tsang eq. 4)
    if (u < 1 - 0.0331 * z * z * z * z) return d * v
    if (Math.log(u) < 0.5 * z * z + d * (1 - v + Math.log(v))) return d * v
  }
}

/** Negative Binomial variate via exact Gamma-Poisson mixture (works for any r > 0). */
function sampleNegBinom(mu: number, r: number): number {
  if (mu <= 0) return 0
  // lambda ~ Gamma(r, mu/r), then demand ~ Poisson(lambda)
  const lambda = sampleGamma(r) * (mu / r)
  return samplePoisson(lambda)
}

/**
 * Seasonal factor based on week-of-year tailored to Philippine hardware & construction:
 * - Feb–Apr (Weeks 6–17): Post-holiday dry season construction & renovation boom (1.35x - 1.55x)
 * - Oct–Dec (Weeks 40–52): Typhoon season tail & holiday lull (0.65x - 0.80x)
 * - May–Sep: Standard operational baseline (0.95x - 1.10x)
 */
export function constructionSeasonality(weekOfYear: number): number {
  const woy = weekOfYear
  if (woy >= 6 && woy <= 17) {
    // Smooth peak around weeks 10-12 (March)
    const t = (woy - 6) / 11
    const bump = Math.sin(t * Math.PI)
    return 1.35 + 0.2 * bump // 1.35 - 1.55
  }
  if (woy >= 40 && woy <= 52) {
    // Year-end holiday deferral & holiday slowdown
    const t = (woy - 40) / 12
    const dip = Math.sin(t * Math.PI)
    return 0.78 - 0.13 * dip // 0.65 - 0.78
  }
  if (woy >= 26 && woy <= 34) {
    // Mid-year rainy season slight slowdown
    return 0.92
  }
  // Baseline operational months (Jan, May, Jun, Sep)
  return 1.05
}

function seasonality(weekOfYear: number): number {
  return constructionSeasonality(weekOfYear)
}

/** Insert rows in chunks to avoid PostgreSQL parameter limits. */
async function bulkInsert<T extends object>(
  tableName: string,
  rows: T[],
  chunkSize = 1000
): Promise<void> {
  for (let i = 0; i < rows.length; i += chunkSize) {
    const chunk = rows.slice(i, i + chunkSize)
    await db.table(tableName).insert(chunk)
  }
}

export { randFloat, randInt, samplePoisson, sampleGamma, sampleNegBinom, bulkInsert }
export type { SkuParams, PendingPO, HolidayEntry }

// ──────────────────────────────────────────────────────────────────────────────
// Main Seeder
// ──────────────────────────────────────────────────────────────────────────────

export default class SalesDataSeeder extends BaseSeeder {
  async run() {
    // ── 1. Load master data ───────────────────────────────────────────────────

    const customers = await User.query().where('user_type', 'customer')
    const variations = await Variation.query().whereNull('deleted_at').where('for_review', false)
    const warehouses = await Warehouse.query().where('is_active', true).orderBy('id', 'asc')
    let suppliers = await Supplier.query().whereNull('deleted_at')

    // Bootstrap mock suppliers if none exist — needed for PO replenishment simulation
    if (suppliers.length === 0) {
      console.log('SalesDataSeeder: No suppliers found — bootstrapping 3 mock suppliers…')
      const mockSuppliers = [
        { name: 'Verdante Timber Supply Co.', email: null, phoneNumber: null },
        { name: 'Pinnacle Board Solutions Inc.', email: null, phoneNumber: null },
        { name: 'CoreEdge Materials Corp.', email: null, phoneNumber: null },
      ]
      for (const ms of mockSuppliers) {
        await Supplier.create({
          name: ms.name,
          purchaseType: 'General Purchase' as any,
        })
      }
      suppliers = await Supplier.query().whereNull('deleted_at')
      console.log(`SalesDataSeeder: Created ${suppliers.length} mock suppliers.`)
    }

    if (customers.length === 0 || variations.length === 0 || warehouses.length === 0) {
      console.log('SalesDataSeeder: Missing customers, variations, or warehouses — skipping.')
      return
    }

    const wpRows = await db.from('warehouse_prices').select('variation_id', 'warehouse_id', 'price')
    const warehousePriceMap = new Map<string, number>()
    for (const r of wpRows) {
      warehousePriceMap.set(`${r.variation_id}|${r.warehouse_id}`, Number(r.price))
    }

    // Pick one employee/admin user as the "system" actor for POs / releases
    const systemUser = await User.query()
      .whereNot('user_type', 'customer')
      .orderBy('created_at', 'asc')
      .first()

    if (!systemUser) {
      console.log('SalesDataSeeder: No staff user found — skipping.')
      return
    }

    // ── 2. Load holidays lookup map ───────────────────────────────────────────

    const holidaysPath = app.makePath('database/data/holidays.json')
    let holidayMap = new Map<string, boolean>() // date string -> isMajor
    try {
      const raw: HolidayEntry[] = JSON.parse(readFileSync(holidaysPath, 'utf-8'))
      for (const h of raw) {
        holidayMap.set(h.date, h.isMajor)
      }
      console.log(`SalesDataSeeder: Loaded ${holidayMap.size} holidays.`)
    } catch {
      console.warn(
        'SalesDataSeeder: Could not load holidays.json — proceeding without holiday adjustments.'
      )
    }

    // ── 3. Seed supplier_stocks (acquisition prices) ──────────────────────────

    console.log('SalesDataSeeder: Seeding supplier_stocks…')
    // Delete existing supplier_stocks for clean re-seed
    await db.from('supplier_stocks').delete()

    const supplierStockRows: object[] = []
    const supplierStockPriceMap = new Map<string, number>() // "variationId|supplierId" -> price

    if (suppliers.length > 0) {
      for (const variation of variations) {
        const srp = Number(variation.srp) || Number(variation.price) || 1000
        // Assign each variation to 1–2 random suppliers
        const assignedSuppliers = suppliers
          .slice()
          .sort(() => Math.random() - 0.5)
          .slice(0, Math.min(2, suppliers.length))

        for (const supplier of assignedSuppliers) {
          const supplierPrice = Number.parseFloat((srp * randFloat(0.45, 0.65)).toFixed(2))
          const stockId = randomUUID()
          supplierStockRows.push({
            id: stockId,
            variation_id: variation.id,
            supplier_id: supplier.id,
            status: 'ACTIVE',
            price: supplierPrice,
            quantity_promised: null,
            updated_by_user_id: systemUser.id,
            created_at: new Date(),
            updated_at: new Date(),
          })
          supplierStockPriceMap.set(`${variation.id}|${supplier.id}`, supplierPrice)
        }
      }
      await bulkInsert('supplier_stocks', supplierStockRows)
      console.log(`SalesDataSeeder: Inserted ${supplierStockRows.length} supplier_stocks.`)

      // Keep the canonical variation cost in sync with the positive supplier quotes.
      // This runs after supplier_stocks are inserted so seeded inventory can be valued at cost.
      const averagePriceRows = await db
        .from('supplier_stocks')
        .whereNotNull('price')
        .where('price', '>', 0)
        .select('variation_id')
        .avg('price as average_price')
        .groupBy('variation_id')

      for (const row of averagePriceRows) {
        const averagePrice = Number(row.average_price ?? 0)
        if (averagePrice > 0) {
          await db
            .from('variations')
            .where('id', row.variation_id)
            .update({ buying_price: Number(averagePrice.toFixed(2)) })
        }
      }

      console.log(
        `SalesDataSeeder: Synchronized buying_price for ${averagePriceRows.length} variations.`
      )
    }

    // ── 4. Seed customer_product_discounts (~20% of customer-variation pairs) ─

    console.log('SalesDataSeeder: Seeding customer_product_discounts…')
    await db.from('customer_product_discounts').delete()

    const discountMap: DiscountMap = {}
    const discountRows: object[] = []

    for (const customer of customers) {
      for (const variation of variations) {
        if (Math.random() > 0.2) continue
        const srp = Number(variation.srp) || Number(variation.price) || 1000
        const discountPct = randFloat(0.1, 0.3)
        const adjustedPrice = Number.parseFloat((srp * (1 - discountPct)).toFixed(2))
        discountMap[`${customer.id}|${variation.id}`] = adjustedPrice
        discountRows.push({
          user_id: customer.id,
          variation_id: variation.id,
          price: srp,
          adjusted_price: adjustedPrice,
          status: CustomerProductDiscountStatus.APPROVED,
          created_at: new Date(),
          updated_at: new Date(),
        })
      }
    }
    await bulkInsert('customer_product_discounts', discountRows)
    console.log(`SalesDataSeeder: Inserted ${discountRows.length} customer_product_discounts.`)

    // ── 5. Build per-SKU simulation parameters ────────────────────────────────

    // Warehouse weight map — primary (Bulacan) = 1.0, others = 0.75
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

    // ── 6. Initialize on-hand stock state ─────────────────────────────────────

    // onHand["variationId|warehouseId"] = quantity
    const onHand = new Map<string, number>()
    // pendingPOs per warehouse-variation
    const pendingPOs: PendingPO[] = []

    for (const sku of skuParams) {
      for (const wh of warehouses) {
        const muBase = sku.warehouseDailyMeans.get(wh.id) ?? 0
        const weeklyDemand = muBase * 7
        const roll = Math.random()
        let initialQty: number
        if (roll < 0.08) {
          // Critical initial stock: 4 - 9 units
          initialQty = randInt(4, 9)
        } else if (roll < 0.25) {
          // Low initial stock: 12 - 22 units
          initialQty = randInt(12, 22)
        } else {
          // Moderate initial stock: 1.5x - 2.5x weekly demand, minimum 26 (healthy)
          initialQty = Math.max(26, Math.ceil(weeklyDemand * randFloat(1.5, 2.5)))
        }
        onHand.set(`${sku.variationId}|${wh.id}`, initialQty)
      }
    }

    // ── 7. Simulation loop buffers ────────────────────────────────────────────

    // Snapshot the canonical acquisition cost for seeded fulfilled orders.
    const buyingPriceRows = await db
      .from('variations')
      .whereIn(
        'id',
        skuParams.map((sku) => sku.variationId)
      )
      .select('id', 'buying_price')
    const buyingPriceByVariation = new Map<number, number | null>(
      buyingPriceRows.map((row) => [
        row.id,
        row.buying_price === null ? null : Number(row.buying_price),
      ])
    )

    // customer orders
    const customerOrderRows: object[] = []
    const customerOrderItemRows: object[] = []
    const orderStatusHistoryRows: object[] = []
    const paymentApprovalRows: object[] = []
    const paymentApprovalHistoryRows: object[] = []
    const releaseFormRows: object[] = []
    const releaseAllocationRows: object[] = []
    // release_items are built post-insert from inserted order_item ids (see step 9)
    const warehouseReleaseQueueRows: object[] = []

    // inventory/stock
    const inventoryOrderRows: object[] = []
    const inventoryOrderItemRows: object[] = []
    const inventoryOrderStaffRows: object[] = []
    const purchaseRequisitionRows: object[] = []
    const purchaseRequisitionItemRows: object[] = []
    const purchaseOrderRows: object[] = []
    const warehouseStockBatchRows: object[] = []
    const stockMovementRows: object[] = []
    const snapshotRows: object[] = []
    const snapshotItemRows: object[] = []

    // tracking IDs (sequential for customer_orders.tracking_id_number)
    let trackingIdCounter = 100001
    let releaseFormCounter = 1
    // Note: release_items rows are built post-insert using DB-assigned IDs (see step 9)

    // ── 8. Simulate ───────────────────────────────────────────────────────────

    const simStart = DateTime.fromISO('2024-01-01', { zone: 'Asia/Manila' })
    const simEnd = DateTime.now().setZone('Asia/Manila').startOf('day')
    const totalDays = Math.floor(simEnd.diff(simStart, 'days').days)

    console.log(
      `SalesDataSeeder: Simulating ${totalDays} days (${simStart.toISODate()} → ${simEnd.toISODate()})…`
    )

    // Track warehouse_stocks for final upsert
    // warehouseStockState["variationId|warehouseId"] -> { good, warehouseStockId, criticalLevel, lowStockLevel }
    const warehouseStockState = new Map<
      string,
      { good: number; wsId: number; criticalLevel: number; lowStockLevel: number }
    >()

    // Pre-load current warehouse_stocks ids
    const existingWS = await WarehouseStock.all()
    for (const ws of existingWS) {
      warehouseStockState.set(`${ws.variationId}|${ws.warehouseId}`, {
        good: onHand.get(`${ws.variationId}|${ws.warehouseId}`) ?? 0,
        wsId: ws.id,
        criticalLevel: Number(ws.criticalLevel ?? 10),
        lowStockLevel: Number(ws.lowStockLevel ?? 25),
      })
    }

    for (let d = 0; d < totalDays; d++) {
      const currentDate = simStart.plus({ days: d })
      const isoDate = currentDate.toISODate()!
      const weekOfYear = currentDate.weekNumber
      const isMonday = currentDate.weekday === 1

      // Holiday factor
      let Ht = 1.0
      if (holidayMap.has(isoDate)) {
        Ht = holidayMap.get(isoDate) ? 0.7 : 0.85
      }

      // Seasonality
      const St = seasonality(weekOfYear)

      // Determine if a global promotion campaign is active this week
      const isCampaignWeek =
        (weekOfYear >= 23 && weekOfYear <= 25) || (weekOfYear >= 45 && weekOfYear <= 48)

      // ── A. Deliver pending POs arriving today ─────────────────────────────

      const arrivingPOs = pendingPOs.filter((po) => po.deliveryDate === isoDate)
      for (const po of arrivingPOs) {
        const key = `${po.variationId}|${po.warehouseId}`
        const prevQty = onHand.get(key) ?? 0
        const newQty = prevQty + po.quantity
        onHand.set(key, newQty)

        // Finalize inventory_order status to 'completed'
        // (already inserted as 'pending', update via batch update rows later)
        // We record stock movement and batch
        const wsEntry = warehouseStockState.get(key)
        const wsId = wsEntry?.wsId

        // Stock batch
        if (wsId !== undefined) {
          warehouseStockBatchRows.push({
            warehouse_stock_id: wsId,
            supplier_id: po.supplierId,
            source_warehouse_id: null,
            lot_number: `LOT-${po.inventoryOrderId.slice(0, 8).toUpperCase()}`,
            good: po.quantity,
            semi_damaged: 0,
            damaged: 0,
            source_type: StockSourceType.SUPPLIER,
            created_at: currentDate.set({ hour: 9 }).toJSDate(),
            updated_at: currentDate.set({ hour: 9 }).toJSDate(),
          })
        }

        // Stock movement (inbound)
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
          created_at: currentDate.set({ hour: 9 }).toJSDate(),
        })

        // Update warehouse stock state
        if (wsEntry) wsEntry.good = newQty
      }
      // Remove delivered POs from pending
      for (let i = pendingPOs.length - 1; i >= 0; i--) {
        if (pendingPOs[i].deliveryDate === isoDate) pendingPOs.splice(i, 1)
      }

      // ── B. Fulfill customer demand (5–7 orders per warehouse per day) ────────

      for (const wh of warehouses) {
        const numOrdersToday = randInt(5, 7)
        for (let o = 0; o < numOrdersToday; o++) {
          // Pick a random customer for today's order from this warehouse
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

            // Price factor
            let discount = 0
            let Eit = 1.0
            if (isCampaignWeek) {
              discount = 0.15
              Eit = Math.exp(sku.eta * discount)
            } else if (Math.random() < 0.15) {
              discount = 0.1
              Eit = Math.exp(sku.eta * discount)
            }

            const muDaily = muBase * St * Ht * Eit

            // Contractor bulk demand surge: during peak construction weeks (Feb-Apr),
            // or with 7% baseline chance, a contractor orders in bulk (2.5x - 4.5x normal demand)
            const isContractorSurge =
              (weekOfYear >= 6 && weekOfYear <= 17 && Math.random() < 0.12) || Math.random() < 0.05
            const effectiveMu = isContractorSurge ? muDaily * randFloat(2.5, 4.5) : muDaily

            // Realize demand
            const demand = sku.isFastMoving
              ? samplePoisson(effectiveMu)
              : sampleNegBinom(effectiveMu, sku.r)

            if (demand <= 0) continue

            const available = onHand.get(key) ?? 0
            const sales = Math.min(available, demand)
            if (sales <= 0) continue

            // Decrement stock
            const newQty = available - sales
            onHand.set(key, newQty)

            const wsEntry = warehouseStockState.get(key)
            if (wsEntry) wsEntry.good = newQty

            // Determine unit price
            const whPrice = warehousePriceMap.get(`${sku.variationId}|${wh.id}`) ?? 0
            const customPrice = discountMap[`${customer.id}|${sku.variationId}`]
            const basePrice = customPrice ?? whPrice
            const unitPrice = Number.parseFloat((basePrice * (1 - discount)).toFixed(2))
            const itemSubtotal = Number.parseFloat((unitPrice * sales).toFixed(2))
            const itemDiscountTotal = Number.parseFloat(((whPrice - unitPrice) * sales).toFixed(2))

            orderSubtotal += itemSubtotal
            orderDiscountTotal += itemDiscountTotal

            // Collect for bulk insert later (id will be assigned by DB auto-increment)
            orderItemsForThisOrder.push({
              variationId: sku.variationId,
              quantity: sales,
              unitPrice,
              totalAmount: itemSubtotal,
              discountTotal: itemDiscountTotal,
            })

            // Stock movement (outbound)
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

          // Customer order header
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

          // Order items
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

          // Order lifecycle timestamps: pending -> approved (5 min) -> completed (60 min)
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

          // Payment approval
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

          // Release form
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

          // Warehouse release queue (completed)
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

      // ── C. Daily closing inventory snapshot ────────────────────────────────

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
            snapshot_id: snapshotId, // will be replaced post-insert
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

      // ── D. Periodic review (every Monday) — place supplier POs ────────────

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

            // Select a random supplier that stocks this variation
            const eligibleSuppliers = supplierStockRows
              .filter((r: any) => r.variation_id === sku.variationId)
              .map((r: any) => ({
                supplierId: r.supplier_id as string,
                price: r.price as number,
              }))

            if (eligibleSuppliers.length === 0) continue

            const chosenSupplier =
              eligibleSuppliers[Math.floor(Math.random() * eligibleSuppliers.length)]

            // Realistic lead time: normal 2-3 weeks, with 15% probability of disruption (5-7 weeks, 18% in peak Feb-Apr)
            const isDisrupted =
              (weekOfYear >= 6 && weekOfYear <= 17 && Math.random() < 0.18) || Math.random() < 0.15
            const deliveryWeeks = isDisrupted ? randInt(5, 7) : randInt(2, 3)
            const deliveryDate = currentDate.plus({ weeks: deliveryWeeks })
            const isArrivingAfterSimEnd = deliveryDate > simEnd.plus({ days: 1 })

            const inventoryOrderId = randomUUID()
            const requisitionId = randomUUID()
            const pallets = Math.max(1, Math.ceil(orderQty / 50))
            const totalAmount = orderQty * chosenSupplier.price

            if (!isArrivingAfterSimEnd) {
              // Historical completed PO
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

              // Purchase Requisition & Purchase Order records linking to supplier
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
                updated_at: deliveryDate.set({ hour: 10 }).toJSDate(),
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
                updated_at: deliveryDate.set({ hour: 10 }).toJSDate(),
              })

              // Register pending PO so it lands on delivery day
              pendingPOs.push({
                inventoryOrderId,
                deliveryDate: deliveryDate.toISODate()!,
                variationId: sku.variationId,
                warehouseId: wh.id,
                supplierId: chosenSupplier.supplierId,
                quantity: orderQty,
                unitPrice: chosenSupplier.price,
              })
            } else {
              // In-flight pending PO at simulation cutoff (creates active onOrderStock)
              inventoryOrderRows.push({
                id: inventoryOrderId,
                name: `PO-${inventoryOrderId.slice(0, 8).toUpperCase()}`,
                type: InventoryOrderType.PURCHASE,
                status: InventoryOrderStatus.PENDING,
                expected_delivery_date: deliveryDate.toJSDate(),
                completed_at: null,
                warehouse_id: wh.id,
                note: null,
                created_by: systemUser.id,
                verified_by: null,
                receiving_status: null,
                expected_pallets: pallets,
                expected_containers: null,
                received_pallets: null,
                created_at: currentDate.set({ hour: 8 }).toJSDate(),
                updated_at: currentDate.set({ hour: 8 }).toJSDate(),
              })

              inventoryOrderItemRows.push({
                inventory_order_id: inventoryOrderId,
                variation_id: sku.variationId,
                supply: SupplyType.GOOD,
                expected_amount: orderQty,
                received: 0,
                received_damaged: 0,
                received_semi_damaged: 0,
                created_at: currentDate.set({ hour: 8 }).toJSDate(),
                updated_at: currentDate.set({ hour: 8 }).toJSDate(),
              })

              inventoryOrderStaffRows.push({
                inventory_order_id: inventoryOrderId,
                user_id: systemUser.id,
                created_at: currentDate.set({ hour: 8 }).toJSDate(),
              })

              // Purchase Requisition & Purchase Order records linking to supplier
              purchaseRequisitionRows.push({
                id: requisitionId,
                name: `PR-${inventoryOrderId.slice(0, 8).toUpperCase()}`,
                warehouse_id: wh.id,
                created_by: systemUser.id,
                note: null,
                status: PurchaseRequisitionStatus.PENDING,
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

              // Register in pendingPOs so inventory position (IP) calculation remains accurate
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

    // ── 9. Commit all buffers to database in chunks ───────────────────────────

    console.log(`SalesDataSeeder: Committing buffers…`)
    console.log(`  customer_orders: ${customerOrderRows.length}`)
    console.log(`  customer_order_items: ${customerOrderItemRows.length}`)
    console.log(`  order_status_histories: ${orderStatusHistoryRows.length}`)
    console.log(`  payment_approvals: ${paymentApprovalRows.length}`)
    console.log(`  payment_approval_histories: ${paymentApprovalHistoryRows.length}`)
    console.log(`  release_forms: ${releaseFormRows.length}`)
    console.log(`  warehouse_release_queues: ${warehouseReleaseQueueRows.length}`)
    console.log(`  inventory_orders: ${inventoryOrderRows.length}`)
    console.log(`  inventory_order_items: ${inventoryOrderItemRows.length}`)
    console.log(`  inventory_order_staffs: ${inventoryOrderStaffRows.length}`)
    console.log(`  purchase_requisitions: ${purchaseRequisitionRows.length}`)
    console.log(`  purchase_requisition_items: ${purchaseRequisitionItemRows.length}`)
    console.log(`  purchase_orders: ${purchaseOrderRows.length}`)
    console.log(`  warehouse_stock_batches: ${warehouseStockBatchRows.length}`)
    console.log(`  stock_movements: ${stockMovementRows.length}`)
    console.log(`  inventory_snapshots: ${snapshotRows.length}`)
    console.log(`  inventory_snapshot_items: ${snapshotItemRows.length}`)

    await bulkInsert('customer_orders', customerOrderRows)
    console.log('  ✓ customer_orders')

    await bulkInsert('customer_order_items', customerOrderItemRows)
    console.log('  ✓ customer_order_items')

    // Release form items require actual order_item IDs — query them back
    const insertedOrderItems = await db
      .from('customer_order_items')
      .where('created_at', '>=', simStart.toJSDate())
      .select('id', 'order_id', 'variation_id')

    const orderWarehouseMap = new Map<string, string>()
    for (const r of customerOrderRows as any[]) {
      orderWarehouseMap.set(r.id, r.warehouse_id)
    }

    const orderItemsByOrderId = new Map<string, { id: number; variation_id: number }[]>()
    for (const oi of insertedOrderItems) {
      let list = orderItemsByOrderId.get(oi.order_id)
      if (!list) {
        list = []
        orderItemsByOrderId.set(oi.order_id, list)
      }
      list.push(oi)
    }

    const orderItemSourceMap = new Map<string, any>()
    for (const r of customerOrderItemRows as any[]) {
      orderItemSourceMap.set(`${r.order_id}|${r.variation_id}`, r)
    }

    // Build release_items from release_forms
    const releaseItemRowsFinal: object[] = []
    for (const releaseFormRow of releaseFormRows) {
      const rf = releaseFormRow as any
      const matchingItems = orderItemsByOrderId.get(rf.order_id) ?? []
      for (const oi of matchingItems) {
        const oiRow = orderItemSourceMap.get(`${rf.order_id}|${oi.variation_id}`)
        if (!oiRow) continue
        releaseItemRowsFinal.push({
          release_form_id: rf.id,
          order_item_id: oi.id,
          quantity: oiRow.quantity,
        })
      }
    }

    await bulkInsert('order_status_histories', orderStatusHistoryRows)
    console.log('  ✓ order_status_histories')

    await bulkInsert('payment_approvals', paymentApprovalRows)
    console.log('  ✓ payment_approvals')

    await bulkInsert('payment_approval_histories', paymentApprovalHistoryRows)
    console.log('  ✓ payment_approval_histories')

    await bulkInsert('release_forms', releaseFormRows)
    console.log('  ✓ release_forms')

    if (releaseItemRowsFinal.length > 0) {
      await bulkInsert('release_items', releaseItemRowsFinal)
      console.log('  ✓ release_items')
    }

    await bulkInsert('warehouse_release_queues', warehouseReleaseQueueRows)
    console.log('  ✓ warehouse_release_queues')

    await bulkInsert('inventory_orders', inventoryOrderRows)
    console.log('  ✓ inventory_orders')

    await bulkInsert('inventory_order_items', inventoryOrderItemRows)
    console.log('  ✓ inventory_order_items')

    await bulkInsert('purchase_requisitions', purchaseRequisitionRows)
    console.log('  ✓ purchase_requisitions')

    await bulkInsert('purchase_requisition_items', purchaseRequisitionItemRows)
    console.log('  ✓ purchase_requisition_items')

    await bulkInsert('purchase_orders', purchaseOrderRows)
    console.log('  ✓ purchase_orders')

    // Persist the seeded order-item -> receipt allocation used by each fulfilled sale.
    // The seeded simulation already reduces stock deterministically; this records the
    // corresponding FIFO-like trace without changing the existing stock quantities.
    // Select receipts including completed ones and prefer the actual received quantity
    const receiptRows = await db
      .from('inventory_order_items as ioi')
      .join('inventory_orders as io', 'io.id', 'ioi.inventory_order_id')
      .where('io.type', 'purchase')
      .whereIn('io.status', ['pending', 'shipped', 'received', 'completed'])
      .select(
        'ioi.id',
        'ioi.variation_id',
        'io.warehouse_id',
        db.raw('COALESCE(ioi.received, ioi.expected_amount, 0) as available_amount')
      )

    const availableReceipts = new Map<number, number>()
    for (const receipt of receiptRows) {
      availableReceipts.set(receipt.id, Number(receipt.available_amount ?? 0))
    }

    const receiptRowsByWhVar = new Map<string, any[]>()
    for (const receipt of receiptRows) {
      const key = `${receipt.warehouse_id}|${receipt.variation_id}`
      let list = receiptRowsByWhVar.get(key)
      if (!list) {
        list = []
        receiptRowsByWhVar.set(key, list)
      }
      list.push(receipt)
    }

    const releaseItemRows = await db.from('release_items').select('id', 'order_item_id', 'quantity')
    const releaseItemByOrderItem = new Map<number, any>(
      releaseItemRows.map((item: any) => [item.order_item_id, item])
    )

    for (const orderItem of insertedOrderItems as any[]) {
      const source = orderItemSourceMap.get(`${orderItem.order_id}|${orderItem.variation_id}`)
      const releaseItem = releaseItemByOrderItem.get(orderItem.id)
      if (!source || !releaseItem) continue
      let remaining = Number(source.quantity)
      const orderWarehouseId = orderWarehouseMap.get(orderItem.order_id) ?? null
      const matchingReceipts =
        receiptRowsByWhVar.get(`${orderWarehouseId}|${orderItem.variation_id}`) ?? []
      for (const receipt of matchingReceipts) {
        const available = availableReceipts.get(receipt.id) ?? 0
        const quantity = Math.min(remaining, available)
        if (quantity <= 0) continue
        releaseAllocationRows.push({
          release_item_id: releaseItem.id,
          order_item_id: orderItem.id,
          inventory_order_item_id: receipt.id,
          quantity,
          created_at: source.created_at,
        })
        availableReceipts.set(receipt.id, available - quantity)
        remaining -= quantity
        if (remaining === 0) break
      }
    }

    if (releaseAllocationRows.length > 0) {
      await bulkInsert('release_allocations', releaseAllocationRows)
      console.log(`  ✓ release_allocations (${releaseAllocationRows.length})`)
    }

    if (inventoryOrderStaffRows.length > 0) {
      await bulkInsert('inventory_order_staff', inventoryOrderStaffRows)
      console.log('  ✓ inventory_order_staff')
    }

    if (warehouseStockBatchRows.length > 0) {
      await bulkInsert('warehouse_stock_batches', warehouseStockBatchRows)
      console.log('  ✓ warehouse_stock_batches')
    }

    await bulkInsert('stock_movements', stockMovementRows)
    console.log('  ✓ stock_movements')

    // ── 10. Inventory snapshots ───────────────────────────────────────────────

    // Insert snapshot headers and get back their IDs
    console.log('  Inserting inventory_snapshots…')
    const snapshotIds: number[] = []
    const snapChunkSize = 500
    for (let i = 0; i < snapshotRows.length; i += snapChunkSize) {
      const chunk = snapshotRows.slice(i, i + snapChunkSize)
      const inserted = await db.table('inventory_snapshots').insert(chunk).returning(['id'])
      for (const row of inserted) {
        snapshotIds.push(Number(row.id))
      }
    }

    // Reassign snapshot_id in snapshot items using ordered matching
    const snapshotItemsPerSnapshot = skuParams.length
    const correctedSnapshotItems: object[] = []

    for (const [si, snapId] of snapshotIds.entries()) {
      const base = si * snapshotItemsPerSnapshot
      for (let j = 0; j < snapshotItemsPerSnapshot; j++) {
        const item = snapshotItemRows[base + j] as any
        if (!item) continue
        correctedSnapshotItems.push({
          ...item,
          snapshot_id: snapId,
        })
      }
    }

    await bulkInsert('inventory_snapshot_items', correctedSnapshotItems)
    console.log('  ✓ inventory_snapshot_items')

    // ── 11. Update warehouse_stocks to final simulation state ─────────────────

    console.log('SalesDataSeeder: Updating final warehouse_stocks…')
    for (const ws of existingWS) {
      const key = `${ws.variationId}|${ws.warehouseId}`
      const finalGood = onHand.get(key) ?? ws.good
      await db
        .from('warehouse_stocks')
        .where('id', ws.id)
        .update({ good: finalGood, updated_at: new Date() })
    }
    console.log('  ✓ warehouse_stocks updated.')

    const missingCostSummary = await db
      .from('warehouse_stocks as ws')
      .join('variations as v', 'v.id', 'ws.variation_id')
      .where('ws.good', '>', 0)
      .where((query) => {
        query.whereNull('v.buying_price').orWhere('v.buying_price', '<=', 0)
      })
      .select(
        db.raw('COUNT(*)::int as missing_variation_count'),
        db.raw('COALESCE(SUM(ws.good), 0)::int as missing_units')
      )
      .first()

    const missingVariationCount = Number(missingCostSummary?.missing_variation_count ?? 0)
    const missingUnits = Number(missingCostSummary?.missing_units ?? 0)
    if (missingVariationCount > 0) {
      console.warn(
        `SalesDataSeeder: ${missingVariationCount} stocked variations (${missingUnits} units) have no usable buying_price.`
      )
    } else {
      console.log('SalesDataSeeder: Cost coverage check passed for positive warehouse stock.')
    }

    console.log(
      `\nSalesDataSeeder: ✅ 2-year stateful simulation complete. ${totalDays} days simulated.`
    )
  }
}
