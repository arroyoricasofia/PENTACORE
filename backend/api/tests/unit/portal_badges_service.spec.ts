import { test } from '@japa/runner'
import { PortalBadgesService } from '#services/portal_badges_service'
import User from '#models/user'
import { UserType } from '@pentacore/models'

test.group('PortalBadgesService', () => {
  test('returns empty badge counts with all 5 alert tiers for customer users', async ({
    assert,
  }) => {
    const service = new PortalBadgesService()
    const customerUser = new User()
    customerUser.id = 'customer-1'
    customerUser.userType = UserType.CUSTOMER

    const counts = await service.getBadgeCounts(customerUser)

    assert.equal(counts.inventory.criticalStock, 0)
    assert.equal(counts.inventory.lowStock, 0)
    assert.equal(counts.forecast.criticalStockout, 0)
    assert.equal(counts.forecast.highStockout, 0)
    assert.equal(counts.forecast.overstock, 0)
    assert.equal(counts.inventory._total, 0)
    assert.equal(counts.forecast._total, 0)
    assert.equal(counts.totals.all, 0)
    assert.deepEqual(counts.byWarehouse, {})
  })

  test('returns empty badge counts for guest customers', async ({ assert }) => {
    const service = new PortalBadgesService()
    const guestUser = new User()
    guestUser.id = 'guest-1'
    guestUser.userType = UserType.GUEST_CUSTOMER

    const counts = await service.getBadgeCounts(guestUser)

    assert.equal(counts.inventory.criticalStock, 0)
    assert.equal(counts.inventory.lowStock, 0)
    assert.equal(counts.forecast.criticalStockout, 0)
    assert.equal(counts.forecast.highStockout, 0)
    assert.equal(counts.forecast.overstock, 0)
    assert.equal(counts.inventory._total, 0)
    assert.equal(counts.forecast._total, 0)
    assert.equal(counts.totals.all, 0)
  })

  test('invalidate() runs without error', async ({ assert }) => {
    await PortalBadgesService.invalidate()
    assert.isTrue(true)
  })
})
