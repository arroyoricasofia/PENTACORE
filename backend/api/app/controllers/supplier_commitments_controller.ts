import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import db from '@adonisjs/lucid/services/db'
import Supplier from '#models/supplier'
import SupplierItemCommitment from '#models/supplier_item_commitment'
import UnifiedPolicy from '#policies/unified_policy'
import { PermissionAction, PurchaseOrderType } from '@pentacore/models'

@inject()
export default class SupplierCommitmentsController {
  async index({ params, response, bouncer, logger }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.INVENTORY_READ)

    const variationId = Number(params.variationId)

    logger.trace('SupplierCommitmentsController index called', { variationId })

    const suppliers = await Supplier.query()
      .where('purchaseType', PurchaseOrderType.BACKORDER)
      .preload('address')
      .orderBy('name', 'asc')

    let commitmentsMap: Map<string, SupplierItemCommitment> = new Map()
    let lastUpdated: string | null = null
    let lastUpdatedBy: string | null = null

    if (variationId) {
      const commitments = await SupplierItemCommitment.query()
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
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.INVENTORY_UPDATE)

    const variationId = Number(params.variationId)
    const { commitments } = request.body()
    const user = auth.user!

    if (!Array.isArray(commitments)) {
      return response.badRequest({
        message: 'Invalid payload: commitments array required',
      })
    }

    logger.trace('SupplierCommitmentsController update called', {
      variationId,
      count: commitments.length,
    })

    const trx = await db.transaction()
    try {
      for (const c of commitments) {
        if (!c.supplier_id) continue
        await SupplierItemCommitment.updateOrCreate(
          {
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
      logger.info('SupplierCommitmentsController update succeeded', { variationId })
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
