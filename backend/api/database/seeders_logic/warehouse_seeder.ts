import { BaseSeeder } from '@adonisjs/lucid/seeders'
import Warehouse from '#models/warehouse'
import Address from '#models/address'
import warehouseData from '../data/warehouses.json' with { type: 'json' }

export default class WarehouseSeeder extends BaseSeeder {
  async run() {
    for (const data of warehouseData) {
      // 1. Check if warehouse already exists to get its addressId
      let warehouse = await Warehouse.findBy('name', data.name)
      let address: Address

      if (warehouse) {
        // Update existing address
        address = await Address.findOrFail(warehouse.addressId)
        address.merge({
          addressLine: data.address.addressLine,
          street: data.address.street,
          barangay: data.address.barangay,
          cityMunicipality: data.address.city, // Mapping 'city' to 'cityMunicipality'
          province: data.address.province,
          postalCode: data.address.postalCode,
          countryId: data.address.countryId,
        })
        await address.save()
      } else {
        // Create new address
        address = await Address.create({
          addressLine: data.address.addressLine,
          street: data.address.street,
          barangay: data.address.barangay,
          cityMunicipality: data.address.city,
          province: data.address.province,
          postalCode: data.address.postalCode,
          countryId: data.address.countryId,
        })
      }

      // 2. Create or Update the Warehouse
      await Warehouse.updateOrCreate(
        { name: data.name },
        {
          name: data.name,
          addressId: address.id,
          isActive: data.isActive,
        }
      )
    }
  }
}
