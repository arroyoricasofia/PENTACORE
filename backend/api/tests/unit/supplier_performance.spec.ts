import { test } from '@japa/runner'
import { DateTime } from 'luxon'
import sinon from 'sinon'

test.group('Supplier Performance Metrics Calculations', () => {
  test('correctly computes actual lead time, min, and max across orders', ({ assert }) => {
    const orders = [
      {
        poCreatedAt: DateTime.fromISO('2026-09-01T09:00:00Z'),
        receivedAt: DateTime.fromISO('2026-09-06T09:00:00Z'), // 5.0 days
      },
      {
        poCreatedAt: DateTime.fromISO('2026-09-01T09:00:00Z'),
        receivedAt: DateTime.fromISO('2026-09-08T09:00:00Z'), // 7.0 days
      },
      {
        poCreatedAt: DateTime.fromISO('2026-09-01T09:00:00Z'),
        receivedAt: DateTime.fromISO('2026-09-11T09:00:00Z'), // 10.0 days
      },
    ]

    const leadTimes = orders.map((o) =>
      Math.max(0, o.receivedAt.diff(o.poCreatedAt, 'days').as('days'))
    )

    const avgLeadTime =
      Math.round((leadTimes.reduce((a, b) => a + b, 0) / leadTimes.length) * 10) / 10
    const minLeadTime = Math.round(Math.min(...leadTimes) * 10) / 10
    const maxLeadTime = Math.round(Math.max(...leadTimes) * 10) / 10

    assert.equal(avgLeadTime, 7.3)
    assert.equal(minLeadTime, 5.0)
    assert.equal(maxLeadTime, 10.0)
  })

  test('correctly computes lead time deviation with negative (early) and positive (late) delays', ({
    assert,
  }) => {
    const orders = [
      {
        expectedDate: DateTime.fromISO('2026-09-08'),
        receivedAt: DateTime.fromISO('2026-09-07T10:00:00Z'), // -1 day early
      },
      {
        expectedDate: DateTime.fromISO('2026-09-08'),
        receivedAt: DateTime.fromISO('2026-09-08T15:00:00Z'), // 0 days (on time)
      },
      {
        expectedDate: DateTime.fromISO('2026-09-08'),
        receivedAt: DateTime.fromISO('2026-09-11T12:00:00Z'), // +3 days late
      },
    ]

    const deviations = orders.map(
      (o) => o.receivedAt.startOf('day').diff(o.expectedDate.startOf('day'), 'days').days
    )

    const avgDeviation =
      Math.round((deviations.reduce((a, b) => a + b, 0) / deviations.length) * 10) / 10
    const minDelay = Math.round(Math.min(...deviations) * 10) / 10
    const maxDelay = Math.round(Math.max(...deviations) * 10) / 10

    // (-1 + 0 + 3) / 3 = 0.67 -> 0.7
    assert.equal(avgDeviation, 0.7)
    assert.equal(minDelay, -1.0)
    assert.equal(maxDelay, 3.0)
  })

  test('correctly evaluates on-time delivery rate', ({ assert }) => {
    const orders = [
      {
        expectedDate: DateTime.fromISO('2026-09-08'),
        receivedAt: DateTime.fromISO('2026-09-07T10:00:00Z'), // on time
      },
      {
        expectedDate: DateTime.fromISO('2026-09-08'),
        receivedAt: DateTime.fromISO('2026-09-08T18:00:00Z'), // on time (same day)
      },
      {
        expectedDate: DateTime.fromISO('2026-09-08'),
        receivedAt: DateTime.fromISO('2026-09-10T09:00:00Z'), // late (+2 days)
      },
    ]

    let onTimeCount = 0
    for (const o of orders) {
      if (o.receivedAt.startOf('day') <= o.expectedDate.startOf('day')) {
        onTimeCount++
      }
    }

    const otdRate = Math.round((onTimeCount / orders.length) * 1000) / 10
    assert.equal(onTimeCount, 2)
    assert.equal(otdRate, 66.7)
  })

  test('correctly calculates comprehensive quality & fulfillment accuracy with shortage breakdown', ({
    assert,
  }) => {
    const items = [
      { expectedAmount: 100, received: 95, receivedDamaged: 2, receivedSemiDamaged: 1 }, // shortage = 2
      { expectedAmount: 50, received: 48, receivedDamaged: 0, receivedSemiDamaged: 0 }, // shortage = 2
      { expectedAmount: 20, received: 20, receivedDamaged: 0, receivedSemiDamaged: 0 }, // shortage = 0
    ]

    let totalExpectedUnits = 0
    let goodUnitsCount = 0
    let damagedUnitsCount = 0
    let semiDamagedUnitsCount = 0
    let missingUnitsCount = 0

    for (const item of items) {
      totalExpectedUnits += item.expectedAmount
      goodUnitsCount += item.received
      damagedUnitsCount += item.receivedDamaged
      semiDamagedUnitsCount += item.receivedSemiDamaged
      const shortage = Math.max(
        0,
        item.expectedAmount - (item.received + item.receivedDamaged + item.receivedSemiDamaged)
      )
      missingUnitsCount += shortage
    }

    const qualityRate = Math.round((goodUnitsCount / totalExpectedUnits) * 1000) / 10

    assert.equal(totalExpectedUnits, 170)
    assert.equal(goodUnitsCount, 163)
    assert.equal(damagedUnitsCount, 2)
    assert.equal(semiDamagedUnitsCount, 1)
    assert.equal(missingUnitsCount, 4)
    // 163 / 170 = 95.88% -> 95.9%
    assert.equal(qualityRate, 95.9)
  })

  test('SupplerService.computePerformanceMetrics calculates scorecard metrics correctly without live DB', async ({
    assert,
  }) => {
    const { default: app } = await import('@adonisjs/core/services/app')
    const { default: SupplerService } = await import('#services/supplier_service')
    const service = await app.container.make(SupplerService)

    const mockCompletedOrders = [
      {
        createdAt: DateTime.fromISO('2026-09-01T09:00:00Z'),
        inventoryOrder: {
          receivedAt: DateTime.fromISO('2026-09-06T09:00:00Z'),
          expectedDeliveryDate: DateTime.fromISO('2026-09-07T00:00:00Z'),
          items: [
            { expectedAmount: 100, received: 98, receivedDamaged: 1, receivedSemiDamaged: 1 },
          ],
        },
      },
      {
        createdAt: DateTime.fromISO('2026-09-01T09:00:00Z'),
        inventoryOrder: {
          receivedAt: DateTime.fromISO('2026-09-08T09:00:00Z'),
          expectedDeliveryDate: DateTime.fromISO('2026-09-08T00:00:00Z'),
          items: [{ expectedAmount: 50, received: 50, receivedDamaged: 0, receivedSemiDamaged: 0 }],
        },
      },
    ]

    const metrics = service.computePerformanceMetrics(mockCompletedOrders)
    assert.isNotNull(metrics)
    assert.equal(metrics!.completedOrdersCount, 2)
    assert.isNumber(metrics!.avgLeadTimeDays)
    assert.isNumber(metrics!.onTimeDeliveryRate)
    assert.isNumber(metrics!.acceptedQualityRate)
    assert.equal(metrics!.totalExpectedUnits, 150)
  })

  test('SupplerService.getMetricsForSuppliers returns empty Map when supplierIds is empty', async ({
    assert,
  }) => {
    const { default: app } = await import('@adonisjs/core/services/app')
    const { default: SupplerService } = await import('#services/supplier_service')
    const service = await app.container.make(SupplerService)
    const map = await service.getMetricsForSuppliers([])
    assert.equal(map.size, 0)
  })

  test('SupplierStockService.getSupplierStocks returns suppliers with metrics attached (in-memory)', async ({
    assert,
  }) => {
    const { default: Supplier } = await import('#models/supplier')
    const { default: SupplierStock } = await import('#models/supplier_stock')
    const { default: SupplierStockService } = await import('#services/supplier_stock_service')

    const mockSupplier = {
      id: 'supp-1',
      name: 'Pinnacle Board Solutions Inc.',
      toJSON: () => ({ id: 'supp-1', name: 'Pinnacle Board Solutions Inc.' }),
    }

    const mockCommitment = {
      supplierId: 'supp-1',
      status: 'COMMITTED',
      quantityPromised: 100,
      price: 50,
      updatedAt: DateTime.fromISO('2026-09-10T12:00:00Z'),
      updatedBy: { firstName: 'John', lastName: 'Doe' },
    }

    const supplierQueryStub: any = {
      withScopes: () => supplierQueryStub,
      preload: () => supplierQueryStub,
      orderBy: () => Promise.resolve([mockSupplier]),
      then: (resolve: any) => Promise.resolve([mockSupplier]).then(resolve),
    }

    const stockQueryStub: any = {
      where: () => stockQueryStub,
      preload: () => Promise.resolve([mockCommitment]),
      then: (resolve: any) => Promise.resolve([mockCommitment]).then(resolve),
    }

    const supplierStub = sinon.stub(Supplier, 'query').returns(supplierQueryStub)
    const stockStub = sinon.stub(SupplierStock, 'query').returns(stockQueryStub)

    try {
      const mockSupplierService: any = {
        getMetricsForSuppliers: async () => {
          const map = new Map()
          map.set('supp-1', {
            avgLeadTimeDays: 7.3,
            onTimeDeliveryRate: 66.7,
            acceptedQualityRate: 95.9,
          })
          return map
        },
      }

      const service = new SupplierStockService(mockSupplierService)
      const result = await service.getSupplierStocks(1)

      assert.isDefined(result.commitments)
      assert.equal(result.commitments.length, 1)

      const pinnacle = result.commitments.find(
        (entry: any) => entry.supplier.name === 'Pinnacle Board Solutions Inc.'
      )
      assert.isDefined(pinnacle)
      assert.isDefined(pinnacle!.supplier.metrics)
      assert.equal(pinnacle!.supplier.metrics!.avgLeadTimeDays, 7.3)
      assert.equal(pinnacle!.supplier.metrics!.onTimeDeliveryRate, 66.7)
      assert.equal(pinnacle!.supplier.metrics!.acceptedQualityRate, 95.9)
      assert.equal(result.lastUpdatedBy, 'John Doe')
    } finally {
      supplierStub.restore()
      stockStub.restore()
    }
  })
})
