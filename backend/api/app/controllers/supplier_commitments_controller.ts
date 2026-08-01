import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import db from '@adonisjs/lucid/services/db'
import Supplier from '#models/supplier'
import SupplierItemCommitment from '#models/supplier_item_commitment'
import UnifiedPolicy from '#policies/unified_policy'
import { PermissionAction } from '@pentacore/models'

@inject()
export default class SupplierCommitmentsController {
  async index({ params, request, response, bouncer, logger }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.INVENTORY_READ)

    const variationId = Number(params.variationId)
    const warehouseId = request.qs().warehouse_id

    logger.trace('SupplierCommitmentsController index called', { variationId, warehouseId })

    const suppliers = await Supplier.query().preload('address').orderBy('name', 'asc')

    let commitmentsMap: Map<string, SupplierItemCommitment> = new Map()
    let lastUpdated: string | null = null
    let lastUpdatedBy: string | null = null

    if (warehouseId && variationId) {
      const commitments = await SupplierItemCommitment.query()
        .where('warehouse_id', warehouseId)
        .where('variation_id', variationId)
        .preload('updatedBy')

      for (const c of commitments) {
        commitmentsMap.set(c.supplierId, c)
        if (!lastUpdated || c.updatedAt.toISO()! > lastUpdated) {
          lastUpdated = c.updatedAt.toISO()!
          if (c.updatedBy) {
            lastUpdatedBy = `${c.updatedBy.firstName} ${c.updatedBy.lastName}`.trim()
          }
        }
      }
    }

    const data = suppliers.map((supplier) => {
      const commitment = commitmentsMap.get(supplier.id)
      return {
        supplier,
        status: commitment?.status ?? 'NOT_CONTACTED',
        quantityPromised: commitment?.quantityPromised ?? null,
        updatedAt: commitment?.updatedAt ? commitment.updatedAt.toISO() : null,
      }
    })

    return response.ok({
      data: {
        commitments: data,
        lastUpdated,
        lastUpdatedBy,
      },
    })
  }

  async update({ params, request, response, auth, bouncer, logger }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.INVENTORY_READ)

    const variationId = Number(params.variationId)
    const { warehouse_id: warehouseId, commitments } = request.body()
    const user = auth.user!

    if (!warehouseId || !Array.isArray(commitments)) {
      return response.badRequest({
        message: 'Invalid payload: warehouse_id and commitments array required',
      })
    }

    logger.trace('SupplierCommitmentsController update called', {
      variationId,
      warehouseId,
      count: commitments.length,
    })

    const trx = await db.transaction()
    try {
      for (const c of commitments) {
        if (!c.supplier_id) continue
        await SupplierItemCommitment.updateOrCreate(
          {
            warehouseId,
            variationId,
            supplierId: c.supplier_id,
          },
          {
            status: c.status || 'NOT_CONTACTED',
            quantityPromised: c.quantity_promised !== undefined ? c.quantity_promised : null,
            updatedByUserId: user?.id ?? null,
          },
          { client: trx }
        )
      }

      await trx.commit()
      logger.info('SupplierCommitmentsController update succeeded', { variationId, warehouseId })
      const lastUpdatedBy = user ? `${user.firstName} ${user.lastName}`.trim() : null
      return response.ok({
        message: 'Commitments updated successfully',
        lastUpdated: new Date().toISOString(),
        lastUpdatedBy,
      })
    } catch (error) {
      await trx.rollback()
      logger.error('SupplierCommitmentsController update failed', { error })
      return response.internalServerError({ message: 'Failed to update supplier commitments' })
    }
  }
}
