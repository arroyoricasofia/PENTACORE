import type { ApplicationService } from '@adonisjs/core/types'
import { inject } from '@adonisjs/core'
import OpeningInventorySnapshotTask from '#tasks/opening_inventory_snapshot_task'
import ClosingInventorySnapshotTask from '#tasks/closing_inventory_snapshot_task'
import ExpireStaleReturnsTask from '#tasks/expire_stale_returns_task'
import ProcessAccessExpirationsTask from '#tasks/process_access_expirations_task'

@inject()
export default class SchedulerProvider {
  private openingSnapshotTask: OpeningInventorySnapshotTask | null = null
  private closingSnapshotTask: ClosingInventorySnapshotTask | null = null
  private expireStaleReturnsTask: ExpireStaleReturnsTask | null = null
  private processAccessExpirationsTask: ProcessAccessExpirationsTask | null = null

  constructor(protected app: ApplicationService) {}

  async ready() {
    if (this.app.getEnvironment() === 'web') {
      this.openingSnapshotTask = new OpeningInventorySnapshotTask()
      this.closingSnapshotTask = new ClosingInventorySnapshotTask()
      this.expireStaleReturnsTask = new ExpireStaleReturnsTask()
      this.processAccessExpirationsTask = new ProcessAccessExpirationsTask()
    }
  }

  async shutdown() {
    this.openingSnapshotTask?.stop()
    this.closingSnapshotTask?.stop()
    this.expireStaleReturnsTask?.stop()
    this.processAccessExpirationsTask?.stop()
  }
}
