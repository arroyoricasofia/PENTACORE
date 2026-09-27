import logger from '@adonisjs/core/services/logger'
import type { TransactionClientContract } from '@adonisjs/lucid/types/database'
import type { IndexUndeliveredPurchaseOrderItemsRequest } from '@pentacore/validators'
import UndeliveredPurchaseOrderItem from '#models/undelivered_purchase_order_item'

export default class UndeliveredPurchaseOrderItemsService {
  async index(request: IndexUndeliveredPurchaseOrderItemsRequest) {
    logger.info('Indexing undelivered purchase order items', {
      supplierId: request.supplierId,
      query: request.query,
      page: request.page,
      pageSize: request.pageSize,
    })

    const query = UndeliveredPurchaseOrderItem.query()
      .where('supplier_id', request.supplierId)
      .preload('variation', (vq) => {
        vq.preload('product', (pq) => pq.select('id', 'name'))
      })

    if (request.query) {
      const like = `%${request.query.trim()}%`
      query.whereHas('variation', (vq) => {
        vq.whereILike('name', like).orWhereILike('sku', like)
      })
    }

    query
      .join('variations', 'variations.id', 'undelivered_purchase_order_items.variation_id')
      .orderBy('undelivered_purchase_order_items.quantity', 'desc')
      .orderBy('variations.name', 'asc')
      .select('undelivered_purchase_order_items.*')

    const paginated = await query.paginate(request.page, request.pageSize)

    return {
      data: paginated.all().map((row) => ({
        id: row.id,
        supplierId: row.supplierId,
        variationId: row.variationId,
        quantity: row.quantity,
        variation: row.variation
          ? {
              id: row.variation.id,
              name: row.variation.name,
              sku: row.variation.sku,
              product: row.variation.product
                ? { id: row.variation.product.id, name: row.variation.product.name }
                : null,
            }
          : null,
      })),
      meta: paginated.getMeta(),
    }
  }

  async adjust(
    supplierId: string,
    variationId: number,
    delta: number,
    trx?: TransactionClientContract
  ): Promise<UndeliveredPurchaseOrderItem> {
    logger.info('Adjusting undelivered purchase order item', { supplierId, variationId, delta })

    const existing = await UndeliveredPurchaseOrderItem.query({ client: trx })
      .where('supplier_id', supplierId)
      .where('variation_id', variationId)
      .first()

    if (existing) {
      existing.quantity += delta
      if (trx) {
        existing.useTransaction(trx)
      }
      await existing.save()
      return existing
    }

    return UndeliveredPurchaseOrderItem.create(
      { supplierId, variationId, quantity: delta },
      trx ? { client: trx } : undefined
    )
  }

  async set(
    supplierId: string,
    variationId: number,
    quantity: number,
    trx?: TransactionClientContract
  ): Promise<UndeliveredPurchaseOrderItem> {
    logger.info('Setting undelivered purchase order item quantity', {
      supplierId,
      variationId,
      quantity,
    })

    return UndeliveredPurchaseOrderItem.updateOrCreate(
      { supplierId, variationId },
      { quantity },
      trx ? { client: trx } : undefined
    )
  }
}
