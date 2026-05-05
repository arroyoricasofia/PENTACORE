import { BaseCommand } from '@adonisjs/core/ace'
import type { CommandOptions } from '@adonisjs/core/types/ace'
import cache from '@adonisjs/cache/services/main'

export default class ClearCache extends BaseCommand {
  static commandName = 'clear:cache'
  static description = 'Clear the application cache'

  static options: CommandOptions = {
    startApp: true,
  }

  async run() {
    await cache.clear()
    this.logger.success('Cache cleared successfully')
  }
}
