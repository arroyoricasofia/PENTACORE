import emitter from '@adonisjs/core/services/emitter'
const PhysicalCountVarianceListener = () => import('#listeners/physical_count_variance_listener')
const CouponUsageTrackerListener = () => import('#listeners/coupon_usage_tracker_listener')

emitter.on('inventory:opening_physical_count_report_created', [
  PhysicalCountVarianceListener,
  'onOpeningReport',
])
emitter.on('inventory:opening_inventory_snapshot_created', [
  PhysicalCountVarianceListener,
  'onOpeningSnapshot',
])

emitter.on('inventory:closing_physical_count_report_created', [
  PhysicalCountVarianceListener,
  'onClosingReport',
])
emitter.on('inventory:closing_snapshot_created', [
  PhysicalCountVarianceListener,
  'onClosingSnapshot',
])

emitter.on('order:payment_approved', [CouponUsageTrackerListener, 'onOrderApproved'])

emitter.on('refund:payout_confirmed', [CouponUsageTrackerListener, 'onRefundConfirmed'])
