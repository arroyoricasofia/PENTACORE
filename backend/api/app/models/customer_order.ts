import { CustomerOrderSchema } from '#database/schema'
import Variation from '#models/variation'
import type { BelongsTo, HasMany, ManyToMany } from '@adonisjs/lucid/types/relations'
import { belongsTo, hasMany, manyToMany } from '@adonisjs/lucid/orm'
import CustomerOrderItem from '#models/customer_order_item'
import CustomerCoupon from '#models/customer_coupon'
import Warehouse from '#models/warehouse'
import OrderStatusHistory from '#models/order_status_history'

export default class CustomerOrder extends CustomerOrderSchema {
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
  declare statuses: HasMany<typeof OrderStatusHistory>

  @belongsTo(() => CustomerCoupon, {
    foreignKey: 'customer_coupon_id',
  })
  declare customerCoupon: BelongsTo<typeof CustomerCoupon>

  @belongsTo(() => Warehouse)
  declare warehouse: BelongsTo<typeof Warehouse>
}
