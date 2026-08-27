import { BaseSeeder } from '@adonisjs/lucid/seeders'
import ShippingZone from '#models/shipping_zone'
import ShippingRate from '#models/shipping_rate'
import Warehouse from '#models/warehouse'
import { ItemClass } from '@pentacore/models'

export default class ShippingZoneSeeder extends BaseSeeder {
  async run() {
    // 1. Create or update Default Shipping Zone
    const defaultZone = await ShippingZone.updateOrCreate(
      { isDefault: true },
      {
        name: 'Default Shipping Zone',
        isActive: true,
        isDefault: true,
      }
    )

    // 2. Fetch all warehouses to seed default rates
    const warehouses = await Warehouse.all()

    for (const wh of warehouses) {
      // Light items default rate
      await ShippingRate.updateOrCreate(
        {
          warehouseId: wh.id,
          zoneId: defaultZone.id,
          itemClass: ItemClass.LIGHT,
        },
        {
          warehouseId: wh.id,
          zoneId: defaultZone.id,
          itemClass: ItemClass.LIGHT,
          cost: 150.0,
        }
      )

      // Heavy items default rate
      await ShippingRate.updateOrCreate(
        {
          warehouseId: wh.id,
          zoneId: defaultZone.id,
          itemClass: ItemClass.HEAVY,
        },
        {
          warehouseId: wh.id,
          zoneId: defaultZone.id,
          itemClass: ItemClass.HEAVY,
          cost: 500.0,
        }
      )
    }
  }
}
