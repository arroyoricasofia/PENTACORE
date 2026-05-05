import { BaseSeeder } from '@adonisjs/lucid/seeders'
import db from '@adonisjs/lucid/services/db'
import { PermissionAction } from '@pentacore/models'

export default class PermissionsSeeder extends BaseSeeder {
  async run() {
    const names = Array.from(new Set(Object.values(PermissionAction)))

    const existing = await db.from('permissions').select('name')
    const existingSet = new Set<string>(existing.map((r: { name: string }) => r.name))

    const toInsert = names
      .filter((name) => !existingSet.has(name))
      .map((name) => ({ name, created_at: new Date() }))

    if (toInsert.length > 0) {
      await db.table('permissions').insert(toInsert)
    }

    console.log(`Permissions synced: ${toInsert.length} new, ${existingSet.size} already present.`)
  }
}
