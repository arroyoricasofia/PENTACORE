import { BaseCommand } from '@adonisjs/core/ace'
import type { CommandOptions } from '@adonisjs/core/types/ace'
import RolePermissionSeeder from '#database/seeders_logic/role_permission_seeder'
import db from '@adonisjs/lucid/services/db'

export default class SyncPermissions extends BaseCommand {
  static commandName = 'permissions:sync'
  static description =
    'Sync system permissions from PermissionAction enum and update role permissions from roles.json'

  static options: CommandOptions = {
    startApp: true,
  }

  async run() {
    this.logger.info('Syncing permissions from PermissionAction enum and roles.json...')
    const seeder = new RolePermissionSeeder(db.connection())
    await seeder.run()
    this.logger.success('Permissions and role assignments synced successfully!')
  }
}
