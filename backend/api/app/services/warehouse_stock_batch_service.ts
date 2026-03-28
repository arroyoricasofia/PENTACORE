import { DateTime } from 'luxon'
import { type TransactionClientContract } from '@adonisjs/lucid/types/database'
import { StockSourceType, type SupplyType } from '@pentacore/models'
import type WarehouseStock from '#models/warehouse_stock'
import WarehouseStockBatch from '#models/warehouse_stock_batch'
import logger from '@adonisjs/core/services/logger'
import { randomBytes } from 'node:crypto'

export type BatchSource =
  | { supplierId: string; sourceWarehouseId?: never }
  | { sourceWarehouseId: string; supplierId?: never }

export type BatchConsumptionResult = {
  batchId: number
  lotNumber: string
  quantity: number
  supplierId: string | null
  sourceWarehouseId: string | null
}

export default class WarehouseStockBatchService {
  async createBatch(
    warehouseStock: WarehouseStock,
    supplyType: SupplyType,
    quantity: number,
    source: BatchSource,
    trx: TransactionClientContract
  ): Promise<WarehouseStockBatch> {
    logger.info('Creating stock batch', {
      warehouseStockId: warehouseStock.id,
      supplyType,
      quantity,
      source,
    })

    const batch = new WarehouseStockBatch()
    batch.warehouseStockId = warehouseStock.id
    batch.supplierId = source.supplierId ?? null
    batch.sourceWarehouseId = source.sourceWarehouseId ?? null
    batch.lotNumber = this.generateLotNumber()
    batch.sourceType = source.supplierId ? StockSourceType.SUPPLIER : StockSourceType.WAREHOUSE
    batch.setQuantity(supplyType, quantity)
    batch.useTransaction(trx)

    await batch.save()

    logger.info('Stock batch created', { batchId: batch.id, lotNumber: batch.lotNumber })
    return batch
  }

  async consumeFromBatches(
    warehouseStock: WarehouseStock,
    supplyType: SupplyType,
    quantity: number,
    trx: TransactionClientContract
  ): Promise<BatchConsumptionResult[]> {
    logger.info('Consuming from batches (FIFO)', {
      warehouseStockId: warehouseStock.id,
      supplyType,
      quantity,
    })

    const propertyMap: Record<SupplyType, string> = {
      'good': 'good',
      'semi damaged': 'semiDamaged',
      'damaged': 'damaged',
    }

    const batches = await WarehouseStockBatch.query({ client: trx })
      .where('warehouse_stock_id', warehouseStock.id)
      .where(propertyMap[supplyType], '>', 0)
      .orderBy('created_at', 'asc')
      .forUpdate()

    this.assertSufficientBatchStock(batches, supplyType, quantity, warehouseStock.id)

    const consumed: BatchConsumptionResult[] = []
    let remaining = quantity

    for (const batch of batches) {
      if (remaining <= 0) break

      const available = batch.getQuantity(supplyType)
      const take = Math.min(available, remaining)

      batch.useTransaction(trx).setQuantity(supplyType, available - take)
      await batch.save()

      consumed.push({
        batchId: batch.id,
        lotNumber: batch.lotNumber,
        quantity: take,
        supplierId: batch.supplierId,
        sourceWarehouseId: batch.sourceWarehouseId,
      })

      remaining -= take
    }

    logger.info('Batch consumption complete', { consumed })
    return consumed
  }

  private assertSufficientBatchStock(
    batches: WarehouseStockBatch[],
    supplyType: SupplyType,
    required: number,
    warehouseStockId: number
  ): void {
    const totalAvailable = batches.reduce((sum, b) => sum + b.getQuantity(supplyType), 0)

    if (totalAvailable < required) {
      throw new Error(
        `Insufficient batch stock for warehouseStockId=${warehouseStockId} ` +
          `supplyType=${supplyType}: required=${required}, available=${totalAvailable}`
      )
    }
  }

  private generateLotNumber(): string {
    const date = DateTime.now().toFormat('yyyyMMdd')
    const suffix = randomBytes(3).toString('hex').toUpperCase()
    return `LOT-${date}-${suffix}`
  }
}
