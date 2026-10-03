import DailyInventorySnapshotTask from '#tasks/daily_inventory_snapshot_task'
import ExpirePendingPaymentOrdersTask from '#tasks/expire_pending_payment_orders_task'
import ExpireStaleReturnsTask from '#tasks/expire_stale_returns_task'
import ProcessEmailQueueTask from '#tasks/process_email_queue_task'
import RunModelPipelineTask from '#tasks/run_model_pipeline_task'
import AutoCompleteDeliveredOrdersTask from '#tasks/auto_complete_delivered_orders_task'

new DailyInventorySnapshotTask()
new ExpirePendingPaymentOrdersTask()
new ExpireStaleReturnsTask()
new ProcessEmailQueueTask()
new RunModelPipelineTask()
new AutoCompleteDeliveredOrdersTask()
