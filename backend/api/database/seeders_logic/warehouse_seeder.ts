import { BaseSeeder } from '@adonisjs/lucid/seeders'
import Warehouse from '#models/warehouse'
import Address from '#models/address'
import warehouseData from '../data/warehouses.json' with { type: 'json' }

export default class WarehouseSeeder extends BaseSeeder {
  async run() {
    const nullableString = (value?: string | null) => {
      const trimmed = value?.trim()
      return trimmed ? trimmed : null
    }

    for (const data of warehouseData) {
      let warehouse =
        (await Warehouse.findBy('storeId', data.storeId)) ||
        (await Warehouse.findBy('name', data.name))
      let address: Address

      if (warehouse) {
        address = await Address.findOrFail(warehouse.addressId)
        address.merge({
          addressLine: data.address.addressLine,
          street: nullableString(data.address.street),
          barangay: data.address.barangay,
          cityMunicipality: data.address.city,
          province: data.address.province,
          postalCode: data.address.postalCode,
          countryId: data.address.countryId,
        })
        await address.save()

        warehouse.merge({
          storeId: data.storeId,
          name: data.name,
          addressId: address.id,
          isActive: data.isActive,
          isDefault: data.isDefault,
        })
        await warehouse.save()
      } else {
        address = await Address.create({
          addressLine: data.address.addressLine,
          street: nullableString(data.address.street),
          barangay: data.address.barangay,
          cityMunicipality: data.address.city,
          province: data.address.province,
          postalCode: data.address.postalCode,
          countryId: data.address.countryId,
        })

        await Warehouse.create({
          storeId: data.storeId,
          name: data.name,
          addressId: address.id,
          isActive: data.isActive,
          isDefault: data.isDefault,
        })
      }
    }
  }
}
