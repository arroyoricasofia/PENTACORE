import db from '@adonisjs/lucid/services/db'
import cache from '@adonisjs/cache/services/main'
import transmit from '@adonisjs/transmit/services/main'
import logger from '@adonisjs/core/services/logger'
import User from '#models/user'
import { AuthService } from '#services/auth_service'
import {
  UserType,
  WarehouseScope,
  PermissionAction,
  type PortalBadgeCountsDto,
  type WarehouseBadgeCounts,
} from '@pentacore/models'
import { inject } from '@adonisjs/core'

let cacheVersion = Date.now()

@inject()
export class PortalBadgesService {
  /**
   * Invalidates all in-memory portal badge caches and broadcasts a realtime update event via Transmit SSE.
   */
  static async invalidate(): Promise<void> {
    cacheVersion = Date.now()
    try {
      transmit.broadcast('portal/badges', { event: 'badge_update' })
    } catch (error) {
      logger.error('Failed to broadcast portal badges invalidation', error)
    }
  }

  /**
   * Retrieves aggregated badge counts for the portal sidebar and module dropdowns.
   * Uses in-memory caching with sub-millisecond response times.
   */
  async getBadgeCounts(user: User): Promise<PortalBadgeCountsDto> {
    if (user.userType === UserType.CUSTOMER || user.userType === UserType.GUEST_CUSTOMER) {
      return this.getEmptyBadgeCounts()
    }

    const isRootOrSystemAdmin =
      user.userType === UserType.ROOT || user.userType === UserType.SYSTEM_ADMIN

    const accessContext = await AuthService.getAccessContext(user.id, user.userType)
    const permissions = new Set<string>(accessContext.permissions)

    const isAdministratorOrOwner =
      accessContext.roles.some(
        (r) => r.toLowerCase() === 'administrator' || r.toLowerCase() === 'owner'
      ) ||
      accessContext.highestRank >= 90 ||
      permissions.has('*')

    const isGlobalWarehouse =
      isRootOrSystemAdmin || isAdministratorOrOwner || user.warehouseScope === WarehouseScope.ALL
    const accessibleWarehouseIds = isGlobalWarehouse ? [] : accessContext.warehouseIds || []

    const warehouseKey = isGlobalWarehouse ? 'all' : [...accessibleWarehouseIds].sort().join(',')

    const cacheKey = `portal:badges:v${cacheVersion}:user:${user.id}:${warehouseKey}`

    return cache.use('memoryOnly').getOrSet({
      key: cacheKey,
      ttl: '30s',
      factory: async () => {
        return this.computeBadgeCounts({
          user,
          isRootOrSystemAdmin,
          isAdministratorOrOwner,
          isGlobalWarehouse,
          accessibleWarehouseIds,
          permissions,
        })
      },
    })
  }

  private async computeBadgeCounts(params: {
    user: User
    isRootOrSystemAdmin: boolean
    isAdministratorOrOwner: boolean
    isGlobalWarehouse: boolean
    accessibleWarehouseIds: string[]
    permissions: Set<string>
  }): Promise<PortalBadgeCountsDto> {
    const {
      isRootOrSystemAdmin,
      isAdministratorOrOwner,
      isGlobalWarehouse,
      accessibleWarehouseIds,
      permissions,
    } = params

    const targetWarehousesSubquery = isGlobalWarehouse
      ? `SELECT id FROM warehouses WHERE is_active = true AND deleted_at IS NULL`
      : `SELECT id FROM warehouses WHERE is_active = true AND deleted_at IS NULL AND id = ANY(?::text[])`

    const bindings = isGlobalWarehouse ? [] : [accessibleWarehouseIds]

    const rawSql = `
      WITH target_warehouses AS (
        ${targetWarehousesSubquery}
      ),
      releasing_counts AS (
        SELECT tw.id AS warehouse_id, (
          (
            SELECT COUNT(*)::int
            FROM customer_orders co
            WHERE co.warehouse_id = tw.id
              AND (
                SELECT osh.status FROM order_status_histories osh
                WHERE osh.order_id = co.id
                ORDER BY osh.created_at DESC, osh.id DESC
                LIMIT 1
              ) IN ('for pickup', 'for delivery', 'partially ready for pickup', 'partially ready for delivery')
              AND NOT EXISTS (
                SELECT 1 FROM warehouse_release_queues wrq
                WHERE wrq.customer_order_tracking_id = co.tracking_id_number
                  AND wrq.completed_at IS NULL
                  AND wrq.status IN ('waiting', 'processing')
              )
          )
          +
          (
            SELECT COUNT(*)::int
            FROM warehouse_release_queues wrq
            WHERE wrq.warehouse_id = tw.id
              AND wrq.status IN ('waiting', 'processing')
              AND wrq.completed_at IS NULL
          )
        ) AS count
        FROM target_warehouses tw
      ),
      receiving_counts AS (
        SELECT tw.id AS warehouse_id, (
          SELECT COUNT(*)::int
          FROM inventory_orders io
          WHERE io.warehouse_id = tw.id
            AND io.status IN ('shipped', 'pending', 'received')
        ) AS count
        FROM target_warehouses tw
      ),
      ordering_counts AS (
        SELECT tw.id AS warehouse_id, (
          SELECT COUNT(*)::int
          FROM purchase_requisitions pr
          WHERE pr.warehouse_id = tw.id
            AND pr.status = 'pending'
        ) AS count
        FROM target_warehouses tw
      ),
      adjustments_counts AS (
        SELECT tw.id AS warehouse_id, (
          SELECT COUNT(*)::int
          FROM adjustments adj
          WHERE adj.warehouse_id = tw.id
            AND adj.status = 'pending'
            AND adj.deleted_at IS NULL
        ) AS count
        FROM target_warehouses tw
      ),
      discrepancies_counts AS (
        SELECT tw.id AS warehouse_id, (
          (
            SELECT COUNT(*)::int
            FROM discrepancy_reports dr
            WHERE dr.warehouse_id = tw.id
              AND dr.status IN ('pending', 'pending_receipt')
          )
          +
          (
            SELECT COUNT(*)::int
            FROM physical_count_reports pcr
            WHERE pcr.warehouse_id = tw.id
              AND pcr.status IN ('opening_pending', 'closing_pending', 'variance_pending')
          )
        ) AS count
        FROM target_warehouses tw
      ),
      critical_stock_counts AS (
        SELECT tw.id AS warehouse_id, (
          SELECT COUNT(*)::int
          FROM warehouse_stocks ws
          JOIN variations v ON v.id = ws.variation_id
          JOIN products p ON p.id = v.product_id
          WHERE ws.warehouse_id = tw.id
            AND ws.is_active = true
            AND (p.type != 'slow moving' OR p.type IS NULL)
            AND ws.critical_level > 0
            AND (ws.good + ws.semi_damaged + ws.damaged - ws.reserved) <= ws.critical_level
        ) AS count
        FROM target_warehouses tw
      ),
      low_stock_counts AS (
        SELECT tw.id AS warehouse_id, (
          SELECT COUNT(*)::int
          FROM warehouse_stocks ws
          JOIN variations v ON v.id = ws.variation_id
          JOIN products p ON p.id = v.product_id
          WHERE ws.warehouse_id = tw.id
            AND ws.is_active = true
            AND (p.type != 'slow moving' OR p.type IS NULL)
            AND ws.low_stock_level > 0
            AND (ws.good + ws.semi_damaged + ws.damaged - ws.reserved) > ws.critical_level
            AND (ws.good + ws.semi_damaged + ws.damaged - ws.reserved) <= ws.low_stock_level
        ) AS count
        FROM target_warehouses tw
      ),
      latest_kpis AS (
        SELECT 
          k.warehouse_id,
          COUNT(*) FILTER (WHERE k.displayed_badge = 'Critical')::int AS critical_stockout,
          COUNT(*) FILTER (WHERE k.displayed_badge = 'High Risk')::int AS high_stockout,
          COUNT(*) FILTER (WHERE k.displayed_badge = 'Overstock')::int AS overstock
        FROM target_warehouses tw
        JOIN sku_warehouse_kpis k ON k.warehouse_id = tw.id
        WHERE k.snapshot_date = (
          SELECT MAX(k2.snapshot_date)
          FROM sku_warehouse_kpis k2
          WHERE k2.warehouse_id = tw.id
        )
        GROUP BY k.warehouse_id
      ),
      actionable_orders_counts AS (
        SELECT tw.id AS warehouse_id, (
          SELECT COUNT(*)::int
          FROM customer_orders co
          WHERE (co.warehouse_id = tw.id OR co.warehouse_id IS NULL)
            AND (
              -- 1. Pending payment proof submission (Quotations in pending payment / pending)
              (
                COALESCE(
                  co.latest_status,
                  (
                    SELECT osh.status FROM order_status_histories osh
                    WHERE osh.order_id = co.id
                    ORDER BY osh.created_at DESC, osh.id DESC
                    LIMIT 1
                  )
                ) IN ('pending payment', 'pending')
                AND co.is_direct_checkout IS NOT TRUE
              )
              OR
              -- 2. Pending payment resubmission
              (
                COALESCE(
                  co.latest_status,
                  (
                    SELECT osh.status FROM order_status_histories osh
                    WHERE osh.order_id = co.id
                    ORDER BY osh.created_at DESC, osh.id DESC
                    LIMIT 1
                  )
                ) = 'payment resubmission'
                OR EXISTS (
                  SELECT 1 FROM payment_approvals pa
                  WHERE pa.target_id = co.id::text
                    AND LOWER(pa.status) = 'for_resubmission'
                )
              )
              OR
              -- 3. Actionable fulfillment / order exceptions
              (
                COALESCE(
                  co.latest_status,
                  (
                    SELECT osh.status FROM order_status_histories osh
                    WHERE osh.order_id = co.id
                    ORDER BY osh.created_at DESC, osh.id DESC
                    LIMIT 1
                  )
                ) IN ('cancel requested', 'awaiting stock', 'failed transit')
              )
            )
        ) AS count
        FROM target_warehouses tw
      ),
      warehouse_breakdown AS (
        SELECT 
          tw.id AS warehouse_id,
          COALESCE(rel.count, 0) AS releasing,
          COALESCE(rec.count, 0) AS receiving,
          COALESCE(ord.count, 0) AS ordering,
          COALESCE(adj.count, 0) AS adjustments,
          COALESCE(disc.count, 0) AS discrepancies,
          COALESCE(crit.count, 0) AS critical_stock,
          COALESCE(low.count, 0) AS low_stock,
          COALESCE(lk.critical_stockout, 0) AS forecast_critical_stockout,
          COALESCE(lk.high_stockout, 0) AS forecast_high_stockout,
          COALESCE(lk.overstock, 0) AS forecast_overstock,
          COALESCE(ao.count, 0) AS actionable_orders
        FROM target_warehouses tw
        LEFT JOIN releasing_counts rel ON rel.warehouse_id = tw.id
        LEFT JOIN receiving_counts rec ON rec.warehouse_id = tw.id
        LEFT JOIN ordering_counts ord ON ord.warehouse_id = tw.id
        LEFT JOIN adjustments_counts adj ON adj.warehouse_id = tw.id
        LEFT JOIN discrepancies_counts disc ON disc.warehouse_id = tw.id
        LEFT JOIN critical_stock_counts crit ON crit.warehouse_id = tw.id
        LEFT JOIN low_stock_counts low ON low.warehouse_id = tw.id
        LEFT JOIN latest_kpis lk ON lk.warehouse_id = tw.id
        LEFT JOIN actionable_orders_counts ao ON ao.warehouse_id = tw.id
      )
      SELECT
        (SELECT COUNT(*)::int FROM payment_approvals 
         WHERE LOWER(status) = 'pending') AS "paymentApprovals",

        (SELECT COUNT(*)::int FROM refund_requests 
         WHERE status IN ('pending', 'under_review', 'awaiting_return', 'awaiting_payout')) AS "refundRequests",

        (SELECT COUNT(DISTINCT user_id)::int FROM customer_product_discounts 
         WHERE status IN ('PENDING', 'PENDING_ADJUSTMENT')) AS "pendingDiscounts",

        (SELECT COUNT(*)::int FROM conversations c
         WHERE (c.status = 'open' OR c.status IS NULL OR c.status != 'closed')
           AND EXISTS (
             SELECT 1 FROM messages m 
             WHERE m.conversation_id = c.id 
               AND (m.direction IN ('inbound', 'INBOUND') OR m.direction IS NULL)
               AND (m.is_read = false OR m.is_read IS NULL)
           )) AS "unreadChats",

        COALESCE((SELECT SUM(releasing)::int FROM warehouse_breakdown), 0) AS "totalReleasing",
        COALESCE((SELECT SUM(receiving)::int FROM warehouse_breakdown), 0) AS "totalReceiving",
        COALESCE((SELECT SUM(ordering)::int FROM warehouse_breakdown), 0) AS "totalOrdering",
        COALESCE((SELECT SUM(adjustments)::int FROM warehouse_breakdown), 0) AS "totalAdjustments",
        COALESCE((SELECT SUM(discrepancies)::int FROM warehouse_breakdown), 0) AS "totalDiscrepancies",
        COALESCE((SELECT SUM(critical_stock)::int FROM warehouse_breakdown), 0) AS "totalCriticalStock",
        COALESCE((SELECT SUM(low_stock)::int FROM warehouse_breakdown), 0) AS "totalLowStock",
        COALESCE((SELECT SUM(forecast_critical_stockout)::int FROM warehouse_breakdown), 0) AS "totalForecastCriticalStockout",
        COALESCE((SELECT SUM(forecast_high_stockout)::int FROM warehouse_breakdown), 0) AS "totalForecastHighStockout",
        COALESCE((SELECT SUM(forecast_overstock)::int FROM warehouse_breakdown), 0) AS "totalForecastOverstock",
        COALESCE((SELECT SUM(actionable_orders)::int FROM warehouse_breakdown), 0) AS "totalActionableOrders",

        (
          SELECT COUNT(*)::int
          FROM customer_orders co
          WHERE (
            -- 1. Pending payment proof submission (Quotations in pending payment / pending)
            (
              COALESCE(
                co.latest_status,
                (
                  SELECT osh.status FROM order_status_histories osh
                  WHERE osh.order_id = co.id
                  ORDER BY osh.created_at DESC, osh.id DESC
                  LIMIT 1
                )
              ) IN ('pending payment', 'pending')
              AND co.is_direct_checkout IS NOT TRUE
            )
            OR
            -- 2. Pending payment resubmission
            (
              COALESCE(
                co.latest_status,
                (
                  SELECT osh.status FROM order_status_histories osh
                  WHERE osh.order_id = co.id
                  ORDER BY osh.created_at DESC, osh.id DESC
                  LIMIT 1
                )
              ) = 'payment resubmission'
              OR EXISTS (
                SELECT 1 FROM payment_approvals pa
                WHERE pa.target_id = co.id::text
                  AND LOWER(pa.status) = 'for_resubmission'
              )
            )
            OR
            -- 3. Actionable fulfillment / order exceptions
            (
              COALESCE(
                co.latest_status,
                (
                  SELECT osh.status FROM order_status_histories osh
                  WHERE osh.order_id = co.id
                  ORDER BY osh.created_at DESC, osh.id DESC
                  LIMIT 1
                )
              ) IN ('cancel requested', 'awaiting stock', 'failed transit')
            )
          )
        ) AS "storeWideActionableOrders",

        COALESCE(
          (SELECT jsonb_object_agg(
            wb.warehouse_id,
            jsonb_build_object(
              'releasing', wb.releasing,
              'receiving', wb.receiving,
              'ordering', wb.ordering,
              'adjustments', wb.adjustments,
              'discrepancies', wb.discrepancies,
              'criticalStock', wb.critical_stock,
              'lowStock', wb.low_stock,
              'forecastCriticalStockout', wb.forecast_critical_stockout,
              'forecastHighStockout', wb.forecast_high_stockout,
              'forecastOverstock', wb.forecast_overstock,
              'actionableOrders', wb.actionable_orders,
              '_total', (wb.releasing + wb.receiving + wb.ordering + wb.adjustments + wb.discrepancies + wb.critical_stock + wb.low_stock + wb.forecast_critical_stockout + wb.forecast_high_stockout + wb.forecast_overstock + wb.actionable_orders)
            )
          ) FROM warehouse_breakdown wb),
          '{}'::jsonb
        ) AS "byWarehouse"
      ;
    `

    const queryResult = await db.rawQuery(rawSql, bindings)
    const row = queryResult.rows?.[0] ?? {}

    // Permission evaluation helpers
    const hasPerm = (actions: PermissionAction[]): boolean => {
      if (isRootOrSystemAdmin || isAdministratorOrOwner || permissions.has('*')) return true
      return actions.some((act) => {
        if (permissions.has(act)) return true
        const [resource] = act.split(':')
        return permissions.has(`${resource}:*`)
      })
    }

    // Permission checks per domain
    const canReadPaymentApprovals = hasPerm([
      PermissionAction.PAYMENT_APPROVAL_READ,
      PermissionAction.PAYMENT_APPROVAL_MANAGE,
    ])
    const canReadRefunds = hasPerm([
      PermissionAction.REFUND_READ,
      PermissionAction.REFUND_APPROVE,
      PermissionAction.REFUND_MANAGE,
    ])
    const canReadDiscounts = hasPerm([
      PermissionAction.CUSTOMER_DISCOUNT_APPROVE,
      PermissionAction.CUSTOMER_DISCOUNT_MANAGE,
    ])
    const canReadOrders = hasPerm([PermissionAction.ORDER_READ, PermissionAction.ORDER_UPDATE])
    const canReadReleasing = hasPerm([
      PermissionAction.RELEASING_READ,
      PermissionAction.RELEASING_MANAGE,
    ])
    const canReadReceiving = hasPerm([
      PermissionAction.RECEIVING_READ,
      PermissionAction.RECEIVING_CONFIRM,
      PermissionAction.RECEIVING_MANAGE,
    ])
    const canReadOrdering = hasPerm([
      PermissionAction.PROCUREMENT_READ,
      PermissionAction.PROCUREMENT_MANAGE,
      PermissionAction.PROCUREMENT_CONFIRM,
    ])
    const canReadAdjustments = hasPerm([
      PermissionAction.ADJUSTMENT_READ,
      PermissionAction.ADJUSTMENT_APPROVE,
      PermissionAction.ADJUSTMENT_CREATE,
    ])
    const canReadDiscrepancies = hasPerm([
      PermissionAction.DISCREPANCIES_READ,
      PermissionAction.DISCREPANCIES_APPROVE,
      PermissionAction.DISCREPANCIES_CREATE,
    ])
    const canReadInventory = hasPerm([PermissionAction.INVENTORY_READ])
    const canReadSales = hasPerm([PermissionAction.SALES_READ])
    const canReadChat = hasPerm([
      PermissionAction.CHAT_READ,
      PermissionAction.CHAT_SEND,
      PermissionAction.CHAT_MANAGE,
    ])

    // Mask counts with permission gates
    const releasing = canReadReleasing ? Number(row.totalReleasing ?? 0) : 0
    const receiving = canReadReceiving ? Number(row.totalReceiving ?? 0) : 0
    const ordering = canReadOrdering ? Number(row.totalOrdering ?? 0) : 0
    const adjustments = canReadAdjustments ? Number(row.totalAdjustments ?? 0) : 0
    const discrepancies = canReadDiscrepancies ? Number(row.totalDiscrepancies ?? 0) : 0
    const criticalStock = canReadInventory ? Number(row.totalCriticalStock ?? 0) : 0
    const lowStock = canReadInventory ? Number(row.totalLowStock ?? 0) : 0
    const forecastCriticalStockout = canReadSales
      ? Number(row.totalForecastCriticalStockout ?? 0)
      : 0
    const forecastHighStockout = canReadSales ? Number(row.totalForecastHighStockout ?? 0) : 0
    const forecastOverstock = canReadSales ? Number(row.totalForecastOverstock ?? 0) : 0

    // Store-wide actionable orders for roles managing orders store-wide (e.g. Sales Manager, Administrator)
    const hasStoreOrderAccess =
      isRootOrSystemAdmin ||
      isAdministratorOrOwner ||
      isGlobalWarehouse ||
      permissions.has('orders:*') ||
      permissions.has('*')

    const actionableOrders = canReadOrders
      ? Number(
          (hasStoreOrderAccess ? row.storeWideActionableOrders : row.totalActionableOrders) ?? 0
        )
      : 0

    const paymentApprovals = canReadPaymentApprovals ? Number(row.paymentApprovals ?? 0) : 0
    const requests = canReadRefunds ? Number(row.refundRequests ?? 0) : 0
    const customers = canReadDiscounts ? Number(row.pendingDiscounts ?? 0) : 0
    const chat = canReadChat ? Number(row.unreadChats ?? 0) : 0

    interface RawWarehouseCounts {
      releasing?: number
      receiving?: number
      ordering?: number
      adjustments?: number
      discrepancies?: number
      criticalStock?: number
      lowStock?: number
      forecastCriticalStockout?: number
      forecastHighStockout?: number
      forecastOverstock?: number
      actionableOrders?: number
    }

    // Process per-warehouse breakdown with permission masking
    const rawByWarehouse: Record<string, RawWarehouseCounts> =
      typeof row.byWarehouse === 'string' ? JSON.parse(row.byWarehouse) : (row.byWarehouse ?? {})

    const byWarehouse: Record<string, WarehouseBadgeCounts> = {}

    for (const [wId, wCounts] of Object.entries(rawByWarehouse)) {
      const wRel = canReadReleasing ? Number(wCounts.releasing ?? 0) : 0
      const wRec = canReadReceiving ? Number(wCounts.receiving ?? 0) : 0
      const wOrd = canReadOrdering ? Number(wCounts.ordering ?? 0) : 0
      const wAdj = canReadAdjustments ? Number(wCounts.adjustments ?? 0) : 0
      const wDisc = canReadDiscrepancies ? Number(wCounts.discrepancies ?? 0) : 0
      const wCrit = canReadInventory ? Number(wCounts.criticalStock ?? 0) : 0
      const wLow = canReadInventory ? Number(wCounts.lowStock ?? 0) : 0
      const wFcCrit = canReadSales ? Number(wCounts.forecastCriticalStockout ?? 0) : 0
      const wFcHigh = canReadSales ? Number(wCounts.forecastHighStockout ?? 0) : 0
      const wFcOver = canReadSales ? Number(wCounts.forecastOverstock ?? 0) : 0
      const wAo = canReadOrders ? Number(wCounts.actionableOrders ?? 0) : 0

      byWarehouse[wId] = {
        releasing: wRel,
        receiving: wRec,
        ordering: wOrd,
        adjustments: wAdj,
        discrepancies: wDisc,
        criticalStock: wCrit,
        lowStock: wLow,
        forecastCriticalStockout: wFcCrit,
        forecastHighStockout: wFcHigh,
        forecastOverstock: wFcOver,
        actionableOrders: wAo,
        _total:
          wRel + wRec + wOrd + wAdj + wDisc + wCrit + wLow + wFcCrit + wFcHigh + wFcOver + wAo,
      }
    }

    const inventoryTotal =
      releasing + receiving + ordering + adjustments + discrepancies + criticalStock + lowStock
    const forecastTotal = forecastCriticalStockout + forecastHighStockout + forecastOverstock
    const storeTotal = paymentApprovals + requests + actionableOrders + customers
    const communicationTotal = chat
    const grandTotal = inventoryTotal + forecastTotal + storeTotal + communicationTotal

    return {
      inventory: {
        releasing,
        receiving,
        ordering,
        adjustments,
        discrepancies,
        criticalStock,
        lowStock,
        _total: inventoryTotal,
      },
      forecast: {
        criticalStockout: forecastCriticalStockout,
        highStockout: forecastHighStockout,
        overstock: forecastOverstock,
        _total: forecastTotal,
      },
      store: {
        paymentApprovals,
        requests,
        orders: actionableOrders,
        customers,
        _total: storeTotal,
      },
      communication: {
        chat,
        _total: communicationTotal,
      },
      totals: {
        all: grandTotal,
      },
      byWarehouse,
    }
  }

  private getEmptyBadgeCounts(): PortalBadgeCountsDto {
    return {
      inventory: {
        releasing: 0,
        receiving: 0,
        ordering: 0,
        adjustments: 0,
        discrepancies: 0,
        criticalStock: 0,
        lowStock: 0,
        _total: 0,
      },
      forecast: {
        criticalStockout: 0,
        highStockout: 0,
        overstock: 0,
        _total: 0,
      },
      store: {
        paymentApprovals: 0,
        requests: 0,
        orders: 0,
        customers: 0,
        _total: 0,
      },
      communication: {
        chat: 0,
        _total: 0,
      },
      totals: {
        all: 0,
      },
      byWarehouse: {},
    }
  }
}
