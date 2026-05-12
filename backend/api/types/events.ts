import type PhysicalCountReport from '#models/physical_count_report'
import type InventorySnapshot from '#models/inventory_snapshot'
import type CustomerOrder from '#models/customer_order'
import type RefundRequest from '#models/refund_request'

declare module '@adonisjs/core/types' {
  interface EventsList {
    'inventory:opening_physical_count_report_created': PhysicalCountReport
    'inventory:opening_inventory_snapshot_created': InventorySnapshot

    'inventory:closing_physical_count_report_created': PhysicalCountReport
    'inventory:closing_snapshot_created': InventorySnapshot

    'order:payment_approved': CustomerOrder
    'refund:payout_confirmed': RefundRequest
  }
}
