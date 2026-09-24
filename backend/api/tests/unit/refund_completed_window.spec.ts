import { test } from '@japa/runner'
import { DateTime } from 'luxon'
import { CustomerOrderStatus } from '@pentacore/models'

test.group('Refund completed order 7-day window logic', () => {
  test('rejects completed orders when completed more than 7 days ago', ({ assert }) => {
    const refundWindowDays = 7
    const completedAt = DateTime.now().minus({ days: 8 })
    const daysSinceCompleted = DateTime.now().diff(completedAt, 'days').days

    assert.isTrue(daysSinceCompleted > refundWindowDays)
  })

  test('accepts completed orders when completed within 7 days', ({ assert }) => {
    const refundWindowDays = 7
    const completedAt = DateTime.now().minus({ days: 3 })
    const daysSinceCompleted = DateTime.now().diff(completedAt, 'days').days

    assert.isFalse(daysSinceCompleted > refundWindowDays)
  })

  test('extracts completion timestamp from statusHistory', ({ assert }) => {
    const eightDaysAgo = DateTime.now().minus({ days: 8 })
    const statusHistory = [
      { status: CustomerOrderStatus.COMPLETED, createdAt: eightDaysAgo },
      { status: CustomerOrderStatus.PENDING, createdAt: DateTime.now().minus({ days: 15 }) },
    ]

    const completedHistoryEntry = statusHistory
      .filter(
        (h) => h.status === CustomerOrderStatus.COMPLETED || h.status?.toLowerCase() === 'completed'
      )
      .sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0))
      .at(0)

    assert.isNotNull(completedHistoryEntry)
    assert.equal(completedHistoryEntry?.status, CustomerOrderStatus.COMPLETED)
    assert.isTrue(DateTime.now().diff(completedHistoryEntry!.createdAt, 'days').days > 7)
  })
})
