import OpeningInventorySnapshotTask from '#tasks/opening_inventory_snapshot_task'
import ClosingInventorySnapshotTask from '#tasks/closing_inventory_snapshot_task'
import ExpirePendingPaymentOrdersTask from '#tasks/expire_pending_payment_orders_task'

new ClosingInventorySnapshotTask()
new OpeningInventorySnapshotTask()
new ExpirePendingPaymentOrdersTask()
