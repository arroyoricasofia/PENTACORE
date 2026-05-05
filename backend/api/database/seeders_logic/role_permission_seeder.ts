import { BaseSeeder } from '@adonisjs/lucid/seeders'
import Role from '#models/role'
import Permission from '#models/permission'
import { PermissionAction } from '@pentacore/models'
import rolesData from '../data/roles.json' with { type: 'json' }

export default class RolePermissionSeeder extends BaseSeeder {
  async run() {
    // 1. Ensure all system permissions exist
    const permissionNames = Array.from(new Set(Object.values(PermissionAction)))
    for (const name of permissionNames) {
      await Permission.updateOrCreate({ name }, { name })
    }
    const allPermissions = await Permission.all()

    // 2. Process each role from JSON
    for (const data of rolesData) {
      const role = await Role.updateOrCreate(
        { roleName: data.name },
        {
          roleName: data.name,
          rank: data.rank,
        }
      )

      // 3. Resolve permission IDs based on rules
      let matchedPermissionIds: number[] = []

      if (data.permissions.includes('*')) {
        // Grand access to EVERYTHING
        matchedPermissionIds = allPermissions.map((p) => p.id)
      } else {
        // Resolve wildcards (e.g., "inventory:*")
        for (const pattern of data.permissions) {
          if (pattern.endsWith(':*')) {
            const prefix = pattern.split(':')[0]
            const matches = allPermissions
              .filter((p) => p.name.startsWith(`${prefix}:`))
              .map((p) => p.id)
            matchedPermissionIds.push(...matches)
          } else {
            // Exact match
            const p = allPermissions.find((permission) => permission.name === pattern)
            if (p) matchedPermissionIds.push(p.id)
          }
        }
      }

      // 4. Sync unique IDs
      await role.related('permissions').sync([...new Set(matchedPermissionIds)])
      console.log(
        `[RoleSeeder] Synced ${matchedPermissionIds.length} permissions for role: ${data.name}`
      )
    }
  }
}
