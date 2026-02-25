import emitter from '@adonisjs/core/services/emitter'
const PhysicalCountVarianceListener = () => import('#listeners/physical_count_variance_listener')

emitter.on('inventory:opening_physical_count_report_created', [
  PhysicalCountVarianceListener,
  'onOpeningReport',
])
emitter.on('inventory:opening_inventory_snapshot_created', [
  PhysicalCountVarianceListener,
  'onClosingSnapshot',
])

emitter.on('inventory:closing_physical_count_report_created', [
  PhysicalCountVarianceListener,
  'onClosingReport',
])
emitter.on('inventory:closing_snapshot_created', [
  PhysicalCountVarianceListener,
  'onClosingSnapshot',
])
