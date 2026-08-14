import { inject } from '@adonisjs/core'
import AuditService from '#services/audit_service'
import WarehousePrice from '#models/warehouse_price'
import Warehouse from '#models/warehouse'
import Variation from '#models/variation'
import type User from '#models/user'
import { DateTime } from 'luxon'
import type { HttpContext } from '@adonisjs/core/http'

@inject()
export class WarehousePricesService {
  constructor(protected audit: AuditService) {}

  /**
   * Get the custom price of a variation for a specific warehouse.
   */
  async getPrice(warehouseId: string, variationId: number) {
    // 1. Verify warehouse exists
    const warehouse = await Warehouse.find(warehouseId)
    if (!warehouse) {
      return null
    }

    // 2. Verify variation exists
    const variation = await Variation.find(variationId)
    if (!variation) {
      return null
    }

    // 3. Find custom price
    const record = await WarehousePrice.query()
      .where('warehouseId', warehouseId)
      .where('variationId', variationId)
      .first()

    return {
      warehouseId,
      variationId,
      price: record ? record.price : variation.price,
      isCustom: !!record,
    }
  }

  /**
   * Sets or updates the custom price of a variation for a specific warehouse.
   */
  async updatePrice(
    warehouseId: string,
    variationId: number,
    price: number,
    actor: User,
    ctx?: HttpContext
  ) {
    // 1. Verify warehouse exists
    await Warehouse.findOrFail(warehouseId)

    // 2. Verify variation exists
    await Variation.findOrFail(variationId)

    // 3. Fetch existing custom price if any
    const existing = await WarehousePrice.query()
      .where('warehouseId', warehouseId)
      .where('variationId', variationId)
      .first()

    let record: WarehousePrice

    if (existing) {
      // Use query update to safely handle composite key
      await WarehousePrice.query()
        .where('warehouseId', warehouseId)
        .where('variationId', variationId)
        .update({
          price,
          updatedAt: DateTime.now().toSQL(),
        })

      record = (await WarehousePrice.query()
        .where('warehouseId', warehouseId)
        .where('variationId', variationId)
        .first())!
    } else {
      record = await WarehousePrice.create({
        warehouseId,
        variationId,
        price,
      })
    }

    // 4. Log audit event
    await this.audit.log(actor, {
      event: existing ? 'warehouse_price.updated' : 'warehouse_price.created',
      auditableType: 'WarehousePrice',
      auditableId: `${warehouseId}:${variationId}`,
      ctx,
    })

    return record
  }
}
