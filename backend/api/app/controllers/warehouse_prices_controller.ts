import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import { WarehousePricesService } from '#services/warehouse_prices_service'
import UnifiedPolicy from '#policies/unified_policy'
import { PermissionAction } from '@pentacore/models'
import { z } from 'zod'

@inject()
export default class WarehousePricesController {
  constructor(protected warehousePrices: WarehousePricesService) {}

  async update({ request, auth, params, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.PRODUCT_UPDATE)
    const warehouseId = params.warehouse_id
    const variationId = Number.parseInt(params.id, 10)

    if (!warehouseId) {
      return response.badRequest('Warehouse ID is required')
    }
    if (Number.isNaN(variationId)) {
      return response.badRequest('Invalid variation ID')
    }

    const schema = z.object({
      price: z.number().min(0, 'Price must be greater than or equal to 0'),
    })
    const validation = schema.safeParse(request.body())
    if (!validation.success) {
      return response.badRequest({ errors: validation.error.message })
    }

    try {
      const record = await this.warehousePrices.updatePrice(
        warehouseId,
        variationId,
        validation.data.price,
        auth.user!,
        request.ctx
      )
      return response.ok(record)
    } catch (error) {
      return response.notFound(error instanceof Error ? error.message : 'Not found')
    }
  }
}
