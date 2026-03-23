import { CustomerOrderSchema } from '#database/schema'
import Variation from '#models/variation'
import type { BelongsTo, HasMany, ManyToMany } from '@adonisjs/lucid/types/relations'
import ReleaseForm from '#models/release_form'
import { belongsTo, computed, hasMany, manyToMany } from '@adonisjs/lucid/orm'
import CustomerOrderItem from '#models/customer_order_item'
import CustomerCoupon from '#models/customer_coupon'
import Warehouse from '#models/warehouse'
import OrderStatusHistory from '#models/order_status_history'
import { CustomerOrderStatus } from '@pentacore/models/enums/customer_order_status.js'
import User from '#models/user'

export default class CustomerOrder extends CustomerOrderSchema {
  @computed()
  get status(): CustomerOrderStatus | null {
    if (!this.statusHistory || this.statusHistory.length === 0) return null

    return this.statusHistory.sort((a, b) => b.createdAt!.toMillis() - a.createdAt!.toMillis())[0]
      .status as CustomerOrderStatus
  }

  @computed()
  get trackingId(): string {
    return `PO-${String(this.trackingIdNumber).padStart(6, '0')}`
  }

  @manyToMany(() => Variation, {
    pivotTable: 'customer_order_items',
    localKey: 'id',
    pivotForeignKey: 'customer_order_id',
    relatedKey: 'id',
    pivotRelatedForeignKey: 'variation_id',
    pivotColumns: [
      'quantity',
      'unit_price',
      'subtotal',
      'discount_total',
      'total_amount',
      'supply',
      'released_quantity',
    ],
    pivotTimestamps: true,
  })
  declare variations: ManyToMany<typeof Variation>

  @hasMany(() => CustomerOrderItem)
  declare items: HasMany<typeof CustomerOrderItem>

  @hasMany(() => OrderStatusHistory)
  declare statusHistory: HasMany<typeof OrderStatusHistory>

  @hasMany(() => ReleaseForm)
  declare releaseForms: HasMany<typeof ReleaseForm>

  @belongsTo(() => CustomerCoupon, {
    foreignKey: 'customer_coupon_id',
  })
  declare customerCoupon: BelongsTo<typeof CustomerCoupon>

  @belongsTo(() => Warehouse)
  declare warehouse: BelongsTo<typeof Warehouse>

  @belongsTo(() => User)
  declare customer: BelongsTo<typeof User>
}
