import factory from '@adonisjs/lucid/factories'
import WarehouseStockBatch from '#models/warehouse_stock_batch'
import { StockSourceType } from '@pentacore/models'

export const WarehouseStockBatchFactory = factory
  .define(WarehouseStockBatch, ({ faker }) => {
    return {
      lotNumber: faker.string.alphanumeric(8).toUpperCase(),
      good: faker.number.int({ min: 0, max: 200 }),
      semiDamaged: faker.number.int({ min: 0, max: 30 }),
      damaged: faker.number.int({ min: 0, max: 10 }),
      sourceType: StockSourceType.SUPPLIER,
      supplierId: null,
      sourceWarehouseId: null,
    }
  })
  .build()
