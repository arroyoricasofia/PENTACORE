import type { ApplicationService } from '@adonisjs/core/types'
import DailyInventorySnapshotTask from '#tasks/daily_inventory_snapshot_task'
import ExpireStaleReturnsTask from '#tasks/expire_stale_returns_task'
import ProcessAccessExpirationsTask from '#tasks/process_access_expirations_task'
import AutoCompleteDeliveredOrdersTask from '#tasks/auto_complete_delivered_orders_task'

export default class SchedulerProvider {
  private dailySnapshotTask: DailyInventorySnapshotTask | null = null
  private expireStaleReturnsTask: ExpireStaleReturnsTask | null = null
  private processAccessExpirationsTask: ProcessAccessExpirationsTask | null = null
  private autoCompleteDeliveredOrdersTask: AutoCompleteDeliveredOrdersTask | null = null

  constructor(protected app: ApplicationService) {}

  async ready() {
    if (this.app.getEnvironment() === 'web') {
      this.dailySnapshotTask = new DailyInventorySnapshotTask()
      this.expireStaleReturnsTask = new ExpireStaleReturnsTask()
      this.processAccessExpirationsTask = new ProcessAccessExpirationsTask()
      this.autoCompleteDeliveredOrdersTask = new AutoCompleteDeliveredOrdersTask()
    }
  }

  async shutdown() {
    this.dailySnapshotTask?.stop()
    this.expireStaleReturnsTask?.stop()
    this.processAccessExpirationsTask?.stop()
    this.autoCompleteDeliveredOrdersTask?.stop()
  }
}
