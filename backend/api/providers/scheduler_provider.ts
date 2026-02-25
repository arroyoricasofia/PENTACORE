import type { ApplicationService } from '@adonisjs/core/types'
import { inject } from '@adonisjs/core'
import OpeningInventorySnapshotTask from '#tasks/opening_inventory_snapshot_task'
import ClosingInventorySnapshotTask from '#tasks/closing_inventory_snapshot_task'

@inject()
export default class SchedulerProvider {
  private openingSnapshotTask: OpeningInventorySnapshotTask | null = null
  private closingSnapshotTask: ClosingInventorySnapshotTask | null = null

  constructor(protected app: ApplicationService) {}

  async ready() {
    if (this.app.getEnvironment() === 'web') {
      new OpeningInventorySnapshotTask()
      new ClosingInventorySnapshotTask()
    }
  }

  async shutdown() {
    this.openingSnapshotTask?.stop()
    this.closingSnapshotTask?.stop()
  }
}
