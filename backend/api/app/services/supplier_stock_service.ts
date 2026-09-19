import { inject } from '@adonisjs/core'
import db from '@adonisjs/lucid/services/db'
import logger from '@adonisjs/core/services/logger'
import Supplier from '#models/supplier'
import SupplierStock from '#models/supplier_stock'
import Variation from '#models/variation'
import type User from '#models/user'
import type { SupplierStocksIndexRequest, UpdateSupplierStocksRequest } from '@pentacore/validators'
import type { TransactionClientContract } from '@adonisjs/lucid/types/database'
import SupplerService from '#services/supplier_service'

@inject()
export default class SupplierStockService {
  constructor(protected supplierService: SupplerService) {}

  async getSupplierStocks(variationId: number) {
    logger.info('Fetching supplier stocks for variation ID: %d', variationId)

    const suppliers = await Supplier.query()
      .withScopes((s) => s.ignoreDeleted())
      .preload('address')
      .orderBy('name', 'asc')

    const commitmentsMap = new Map<string, SupplierStock>()
    let lastUpdated: string | null = null
    let lastUpdatedBy: string | null = null

    if (variationId) {
      const commitments = await SupplierStock.query()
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

    // Batch-fetch performance metrics for all suppliers in one query
    const supplierIds = suppliers.map((s) => s.id)
    const metricsMap = await this.supplierService.getMetricsForSuppliers(supplierIds)

    const data = suppliers.map((supplier) => {
      const commitment = commitmentsMap.get(supplier.id)
      return {
        supplier: {
          ...supplier.toJSON(),
          metrics: metricsMap.get(supplier.id) ?? null,
        },
        status: commitment?.status ?? 'NOT_CONTACTED',
        quantityPromised: commitment?.quantityPromised ?? null,
        price: commitment?.price ?? null,
        updatedAt: commitment?.updatedAt ? commitment.updatedAt.toISO() : null,
      }
    })

    logger.info('Retrieved %d supplier stocks for variation ID: %d', data.length, variationId)

    return {
      commitments: data,
      lastUpdated,
      lastUpdatedBy,
    }
  }

  async indexSupplierStocks(request: SupplierStocksIndexRequest) {
    logger.info('Indexing supplier stocks (variation-first)', request)

    const query = Variation.query()
      .withScopes((s) => s.ignoreDeleted())
      .preload('product', (pq) => pq.select('id', 'name'))
      .preload('supplierStocks', (sq) => {
        sq.where('supplier_id', request.supplierId)
      })
      .select('variations.*')

    if (request.query) {
      const q = `%${request.query.trim()}%`
      query.where((wq) => {
        wq.whereILike('variations.name', q).orWhereILike('variations.sku', q)
      })
    }

    const subCategoryId = request.subCategory
    const categoryId = request.category
    if (subCategoryId) {
      query.whereHas('product', (pq) => {
        pq.where('sub_category_id', subCategoryId)
      })
    } else if (categoryId) {
      query.whereHas('product', (pq) => {
        pq.where('category_id', categoryId)
      })
    }

    // Prioritise variations that already have a supplier stock record for this supplier
    // Using a LEFT JOIN to bring them to the top, then alphabetically by name
    query
      .joinRaw(
        'LEFT JOIN supplier_stocks as ss ON ss.variation_id = variations.id AND ss.supplier_id = ?',
        [request.supplierId]
      )
      .orderByRaw('CASE WHEN ss.id IS NOT NULL THEN 0 ELSE 1 END')
      .orderBy('variations.name', 'asc')

    const paginated = await query.paginate(request.page, request.pageSize)

    // Map to a flat shape: variation object + embedded supplierStock (first match or null)
    const data = paginated.all().map((variation) => {
      const stock = variation.supplierStocks?.[0] ?? null
      return {
        id: variation.id,
        name: variation.name,
        sku: variation.sku,
        productId: variation.productId,
        product: variation.product
          ? { id: variation.product.id, name: variation.product.name }
          : null,
        supplierStock: stock
          ? {
              id: stock.id,
              status: stock.status,
              quantityPromised: stock.quantityPromised,
              price: stock.price,
              updatedAt: stock.updatedAt.toISO(),
            }
          : null,
      }
    })

    logger.info(
      'Retrieved %d variations for supplier %s (page %d)',
      data.length,
      request.supplierId,
      request.page
    )

    return {
      data,
      meta: paginated.getMeta(),
    }
  }

  async updateSupplierStocks(
    variationId: number,
    payload: UpdateSupplierStocksRequest,
    user: User
  ) {
    logger.info(
      'Updating %d supplier commitments for variation ID: %d',
      payload.commitments.length,
      variationId
    )

    const trx = await db.transaction()

    try {
      for (const c of payload.commitments) {
        if (!c.supplierId) continue

        await SupplierStock.updateOrCreate(
          {
            variationId,
            supplierId: c.supplierId,
          },
          {
            status: c.status || 'NOT_CONTACTED',
            quantityPromised: c.quantityPromised !== undefined ? c.quantityPromised : null,
            // NULL means that the supplier has not provided a usable quote yet.
            // Never convert an absent price into a valid-looking zero cost.
            price: c.price !== null && c.price !== undefined ? c.price : null,
            updatedByUserId: user?.id ?? null,
          },
          { client: trx }
        )
      }

      await this.syncVariationBuyingPrice(variationId, trx)
      await trx.commit()
      logger.info('Successfully updated supplier commitments for variation ID: %d', variationId)

      const lastUpdatedBy = user ? `${user.firstName} ${user.lastName}`.trim() : null
      return {
        lastUpdated: new Date().toISOString(),
        lastUpdatedBy,
      }
    } catch (error) {
      await trx.rollback()
      logger.error('Failed to update supplier commitments for variation ID: %d', variationId, error)
      throw error
    }
  }

  /**
   * Keep the variation's fast lookup cost aligned with the usable supplier quotes.
   * Zero, negative, and NULL quotes are intentionally excluded.
   */
  async syncVariationBuyingPrice(
    variationId: number,
    trx: TransactionClientContract
  ): Promise<void> {
    const [averageRow] = await SupplierStock.query({ client: trx })
      .where('variation_id', variationId)
      .whereNotNull('price')
      .where('price', '>', 0)
      .avg('price as average_price')

    const averagePrice = Number(averageRow?.$extras.average_price ?? 0)
    const variation = await Variation.findOrFail(variationId, { client: trx })
    variation.useTransaction(trx).buyingPrice =
      averagePrice > 0 ? Number(averagePrice.toFixed(2)) : null
    await variation.save()
  }

  /**
   * Records the price supplied during PO creation without resetting an
   * existing supplier commitment's status or promised quantity.
   */
  async upsertSupplierStockFromPo(
    variationId: number,
    supplierId: string,
    price: number,
    userId: string,
    trx: TransactionClientContract
  ): Promise<void> {
    const existing = await SupplierStock.query({ client: trx })
      .where('variation_id', variationId)
      .where('supplier_id', supplierId)
      .first()

    if (existing) {
      await SupplierStock.query({ client: trx })
        .where('id', existing.id)
        .update({ price, updatedByUserId: userId })
    } else {
      await SupplierStock.create(
        {
          variationId,
          supplierId,
          status: 'NOT_CONTACTED',
          quantityPromised: null,
          price,
          updatedByUserId: userId,
        },
        { client: trx }
      )
    }

    await this.syncVariationBuyingPrice(variationId, trx)
  }
}
