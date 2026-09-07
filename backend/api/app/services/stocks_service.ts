import { inject } from '@adonisjs/core'
import {
  ProductType,
  StockMovementReference,
  StockMovementTransaction,
  SupplyType,
} from '@pentacore/models'
import WarehouseStock from '#models/warehouse_stock'
import Variation from '#models/variation'
import StockMovement from '#models/stock_movement'
import WarehouseStockBatchService, { BatchSource } from '#services/warehouse_stock_batch_service'
import db from '@adonisjs/lucid/services/db'
import logger from '@adonisjs/core/services/logger'
import { TransactionClientContract } from '@adonisjs/lucid/types/database'
import AuditService from '#services/audit_service'
import type User from '#models/user'
import type { HttpContext } from '@adonisjs/core/http'
import InsufficientStockException from '#exceptions/insufficient_stock_exception'

@inject()
export default class StocksService {
  constructor(
    protected batches: WarehouseStockBatchService,
    protected audit: AuditService
  ) {}

  async updateStock(
    warehouseId: string,
    variationId: number,
    quantity: number,
    supply: SupplyType = SupplyType.GOOD,
    transactionType: StockMovementTransaction,
    referenceType: StockMovementReference,
    referenceId: string,
    transaction?: TransactionClientContract,
    source?: BatchSource,
    actor?: User,
    ctx?: HttpContext
  ) {
    const trx = transaction ?? (await db.transaction())

    const stock = await this.findOrCreateWarehouseStock(warehouseId, variationId, trx)
    const oldValues = stock.toJSON()

    const previousQuantity = stock.getQuantity(supply)
    const newQuantity = previousQuantity + quantity

    if (newQuantity < 0) {
      await stock.load((loader) => {
        loader.load('variation', (v) => v.select('name')).load('warehouse', (w) => w.select('name'))
      })
      throw new InsufficientStockException(
        stock.warehouse.name,
        stock.variation.name,
        supply,
        previousQuantity,
        Math.abs(quantity)
      )
    }

    try {
      await StockMovement.create(
        {
          warehouseId,
          variationId,
          supply,
          transactionType,
          quantity,
          previousQuantity,
          newQuantity,
          referenceType,
          referenceId,
        },
        { client: trx }
      )

      stock.useTransaction(trx).setQuantity(supply, newQuantity)

      const productType = await this.getProductType(variationId, trx)
      if (productType !== ProductType.SLOW) {
        if (stock.good > 0 && !stock.isActive) {
          stock.isActive = true
          logger.info('Auto-activated warehouse stock (fast-moving item with good supply)', {
            warehouseId,
            variationId,
            good: stock.good,
          })
        }
      }

      await stock.save()

      if (quantity > 0 && source) {
        await this.batches.createBatch(stock, supply, quantity, source, trx)
      }

      let consumedBatches = [] as any[]
      if (quantity < 0) {
        consumedBatches = await this.batches.consumeFromBatches(
          stock,
          supply,
          Math.abs(quantity),
          trx,
          previousQuantity
        )
      }

      if (!transaction) {
        await trx.commit()
      }

      // Audit the stock update (do this after commit to avoid locking issues)
      if (actor) {
        await this.audit.log(actor ?? null, {
          event: 'inventory.stock_updated',
          auditableType: 'WarehouseStock',
          auditableId: stock.id.toString(),
          oldValues,
          newValues: stock.toJSON(),
          ctx,
        })
      }

      // return consumed batch details to caller when present
      return consumedBatches
    } catch (error) {
      logger.error('Error updating stock', {
        warehouseId,
        variationId,
        supply,
        quantity,
        errorMessage: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined,
      })
      if (!transaction) {
        await trx.rollback()
      }
      throw error
    }
  }

  async reserveStock(
    warehouseId: string,
    variationId: number,
    quantity: number,
    transaction?: TransactionClientContract,
    supply?: SupplyType,
    allowBackorder: boolean = false,
    actor?: User,
    ctx?: HttpContext
  ) {
    logger.info('Reserving stock', { warehouseId, variationId, quantity, supply, allowBackorder })
    const trx = transaction ?? (await db.transaction())

    const stock = await this.findOrCreateWarehouseStock(warehouseId, variationId, trx)
    const oldValues = stock.toJSON()
    const totalAvailable = stock.good + stock.semiDamaged + stock.damaged - stock.reserved
    const batchAvailable =
      supply !== undefined
        ? await this.batches.getAvailableBatchQuantity(stock, supply, trx)
        : undefined

    const available =
      supply !== undefined
        ? Math.min(stock.getQuantity(supply), batchAvailable ?? 0, totalAvailable)
        : totalAvailable

    if (available < quantity && !allowBackorder) {
      if (!transaction) await trx.rollback()
      throw new Error(
        `Insufficient available stock to reserve: warehouseId=${warehouseId} variationId=${variationId} ` +
          `available=${available} requested=${quantity} supply=${supply ?? 'any'}`
      )
    }

    try {
      stock.useTransaction(trx).reserved += quantity
      await stock.save()

      if (!transaction) {
        await trx.commit()
      }

      if (actor) {
        await this.audit.log(actor, {
          event: 'inventory.stock_reserved',
          auditableType: 'WarehouseStock',
          auditableId: stock.id.toString(),
          oldValues,
          newValues: stock.toJSON(),
          ctx,
        })
      }
    } catch (error) {
      logger.error('Error reserving stock', { warehouseId, variationId, quantity, error })
      if (!transaction) {
        await trx.rollback()
      }
      throw error
    }
  }

  async unreserveStock(
    warehouseId: string,
    variationId: number,
    quantity: number,
    transaction?: TransactionClientContract,
    options?: { allowPartial?: boolean },
    actor?: User,
    ctx?: HttpContext
  ): Promise<number> {
    logger.info('Unreserving stock', { warehouseId, variationId, quantity })
    const trx = transaction ?? (await db.transaction())

    const stock = await this.findOrCreateWarehouseStock(warehouseId, variationId, trx)
    const oldValues = stock.toJSON()
    const reservedBefore = stock.reserved

    let quantityToUnreserve = quantity
    if (stock.reserved < quantityToUnreserve) {
      if (options?.allowPartial) {
        quantityToUnreserve = stock.reserved
      }

      if (quantityToUnreserve === 0) {
        logger.info('Unreserve stock no-op', {
          warehouseId,
          variationId,
          requestedQuantity: quantity,
          unreservedQuantity: 0,
          reservedBefore,
          reservedAfter: stock.reserved,
          allowPartial: Boolean(options?.allowPartial),
        })
        if (!transaction) {
          await trx.commit()
        }
        return 0
      }
    }

    if (stock.reserved < quantityToUnreserve) {
      if (!transaction) await trx.rollback()
      throw new Error(
        `Cannot unreserve more stock than is currently reserved: warehouseId=${warehouseId} variationId=${variationId} ` +
          `reserved=${stock.reserved} requested=${quantityToUnreserve}`
      )
    }

    try {
      stock.useTransaction(trx).reserved -= quantityToUnreserve
      await stock.save()

      logger.info('Unreserve stock applied', {
        warehouseId,
        variationId,
        requestedQuantity: quantity,
        unreservedQuantity: quantityToUnreserve,
        reservedBefore,
        reservedAfter: stock.reserved,
        allowPartial: Boolean(options?.allowPartial),
      })

      if (!transaction) {
        await trx.commit()
      }

      if (actor) {
        await this.audit.log(actor, {
          event: 'inventory.stock_unreserved',
          auditableType: 'WarehouseStock',
          auditableId: stock.id.toString(),
          oldValues,
          newValues: stock.toJSON(),
          ctx,
        })
      }

      return quantityToUnreserve
    } catch (error) {
      logger.error('Error unreserving stock', { warehouseId, variationId, quantity, error })
      if (!transaction) {
        await trx.rollback()
      }
      throw error
    }
  }

  private async findOrCreateWarehouseStock(
    warehouseId: string,
    variationId: number,
    trx: TransactionClientContract
  ): Promise<WarehouseStock> {
    let stock = await WarehouseStock.query({ client: trx })
      .where('warehouse_id', warehouseId)
      .where('variation_id', variationId)
      .forUpdate()
      .first()

    if (!stock) {
      stock = await WarehouseStock.create({ warehouseId, variationId }, { client: trx })
    }

    return stock
  }

  /**
   * Fetches only the product type for a given variation.
   * Uses a single join query so there is no N+1 overhead.
   */
  private async getProductType(
    variationId: number,
    trx: TransactionClientContract
  ): Promise<ProductType | null> {
    const variation = await Variation.query({ client: trx })
      .where('variations.id', variationId)
      .select('variations.id', 'variations.product_id')
      .preload('product', (q) => q.select('id', 'type'))
      .first()

    return variation?.product?.type ?? null
  }
}
