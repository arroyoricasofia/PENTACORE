import { test } from '@japa/runner'
import { SalesService } from '#services/sales_service'

test.group('SalesService.calculateRiskStatus (In-Memory)', () => {
  test('assigns "Overstock" to items with 0 forward demand (P90 = 0) and positive inventory position', ({
    assert,
  }) => {
    const result = SalesService.calculateRiskStatus({
      inventoryPosition: 45,
      onHandStock: 45,
      fPred: { p10: 0, p50: 0, p90: 0 },
      abcClass: 'C',
      xyzClass: 'X',
    })

    assert.equal(result.riskStatus, 'Overstock')
    assert.equal(result.riskDirection, 'over')
    assert.equal(result.baseRisk, 4)
    assert.equal(result.skuDaysOfSupply, 999.0)
    assert.equal(result.demand4w, 0)
  })

  test('assigns "Stable" to items with 0 forward demand and zero inventory position', ({
    assert,
  }) => {
    const result = SalesService.calculateRiskStatus({
      inventoryPosition: 0,
      onHandStock: 0,
      fPred: { p10: 0, p50: 0, p90: 0 },
      abcClass: 'C',
      xyzClass: 'X',
    })

    assert.equal(result.riskStatus, 'Stable')
    assert.equal(result.riskDirection, 'neutral')
    assert.equal(result.baseRisk, 0)
    assert.equal(result.skuDaysOfSupply, 0.0)
    assert.equal(result.demand4w, 0)
  })

  test('assigns "Critical" stockout risk when positive forward demand exists and inventory position is 0', ({
    assert,
  }) => {
    const result = SalesService.calculateRiskStatus({
      inventoryPosition: 0,
      onHandStock: 0,
      fPred: { p10: 10, p50: 25, p90: 40 },
      abcClass: 'B',
      xyzClass: 'Y',
    })

    assert.equal(result.riskStatus, 'Critical')
    assert.equal(result.riskDirection, 'under')
    assert.equal(result.baseRisk, 3)
  })

  test('assigns "Critical" stockout risk when inventory position is below P10 demand', ({
    assert,
  }) => {
    const result = SalesService.calculateRiskStatus({
      inventoryPosition: 5,
      onHandStock: 5,
      fPred: { p10: 10, p50: 25, p90: 40 },
      abcClass: 'B',
      xyzClass: 'Y',
    })

    assert.equal(result.riskStatus, 'Critical')
    assert.equal(result.riskDirection, 'under')
    assert.equal(result.baseRisk, 3)
  })

  test('assigns "High Risk" when inventory position is between P10 and P50', ({ assert }) => {
    const result = SalesService.calculateRiskStatus({
      inventoryPosition: 20,
      onHandStock: 20,
      fPred: { p10: 10, p50: 25, p90: 40 },
      abcClass: 'B',
      xyzClass: 'Y',
    })

    assert.equal(result.riskDirection, 'under')
    assert.equal(result.baseRisk, 2)
  })

  test('assigns "Moderate Risk" when inventory position is between P50 and P90', ({ assert }) => {
    const result = SalesService.calculateRiskStatus({
      inventoryPosition: 30,
      onHandStock: 30,
      fPred: { p10: 10, p50: 25, p90: 40 },
      abcClass: 'B',
      xyzClass: 'Y',
    })

    assert.equal(result.riskDirection, 'under')
    assert.equal(result.baseRisk, 1)
  })

  test('assigns "Overstock" when inventory position exceeds 2.0 * P90 forecast', ({ assert }) => {
    const result = SalesService.calculateRiskStatus({
      inventoryPosition: 85,
      onHandStock: 85,
      fPred: { p10: 10, p50: 25, p90: 40 },
      abcClass: 'B',
      xyzClass: 'Y',
    })

    assert.equal(result.riskStatus, 'Overstock')
    assert.equal(result.riskDirection, 'over')
    assert.equal(result.baseRisk, 4)
  })

  test('assigns "Stable" when inventory position is safely balanced with demand', ({ assert }) => {
    const result = SalesService.calculateRiskStatus({
      inventoryPosition: 60,
      onHandStock: 60,
      fPred: { p10: 10, p50: 25, p90: 40 },
      abcClass: 'B',
      xyzClass: 'Y',
    })

    assert.equal(result.riskStatus, 'Stable')
    assert.equal(result.riskDirection, 'neutral')
    assert.equal(result.baseRisk, 0)
  })
})
