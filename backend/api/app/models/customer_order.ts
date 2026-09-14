import { CustomerOrderSchema } from '#database/schema'
import Variation from '#models/variation'
import type { BelongsTo, HasMany, ManyToMany } from '@adonisjs/lucid/types/relations'
import ReleaseForm from '#models/release_form'
import {
  belongsTo,
  column,
  computed,
  hasMany,
  manyToMany,
  beforeCreate,
  beforeSave,
  afterSave,
  afterDelete,
} from '@adonisjs/lucid/orm'
import encryption from '@adonisjs/core/services/encryption'
import CustomerOrderItem from '#models/customer_order_item'
import CustomerCoupon from '#models/customer_coupon'
import Warehouse from '#models/warehouse'
import OrderStatusHistory from '#models/order_status_history'
import { CustomerOrderStatus } from '@pentacore/models'
import { randomUUID } from 'node:crypto'
import User from '#models/user'
import WarehouseReleaseQueue from '#models/warehouse_release_queue'
import PaymentApproval from '#models/payment_approval'
import { PortalBadgesService } from '#services/portal_badges_service'
import { isValidPhoneNumber } from '@pentacore/validators'

export default class CustomerOrder extends CustomerOrderSchema {
  @beforeCreate()
  static assignUuid(customerOrder: CustomerOrder) {
    if (!customerOrder.id) {
      customerOrder.id = randomUUID()
    }
  }

  @beforeSave()
  static validateCustomerPhone(order: CustomerOrder) {
    if (order.customerPhone && !isValidPhoneNumber(order.customerPhone)) {
      throw new Error('Invalid customer phone number format')
    }
  }

  @afterSave()
  @afterDelete()
  static async onCustomerOrderChange() {
    void PortalBadgesService.invalidate()
  }

  @column({ serializeAs: 'agentId' })
  declare agentId: string | null

  @column({ serializeAs: 'paymentMethodType' })
  declare paymentMethodType: string | null

  @column({ serializeAs: 'channelCode' })
  declare channelCode: string | null

  @column({
    serializeAs: 'xenditId',
    prepare: (value) => (value !== null && value !== undefined ? encryption.encrypt(value) : null),
    consume: (value) => {
      if (!value) return null
      try {
        const decrypted = encryption.decrypt<string>(value)
        return decrypted === null ? value : decrypted
      } catch {
        return value
      }
    },
  })
  declare xenditId: string | null

  @column({
    serializeAs: 'paymentUrl',
    prepare: (value) => (value !== null && value !== undefined ? encryption.encrypt(value) : null),
    consume: (value) => {
      if (!value) return null
      try {
        const decrypted = encryption.decrypt<string>(value)
        return decrypted === null ? value : decrypted
      } catch {
        return value
      }
    },
  })
  declare paymentUrl: string | null

  @column({
    prepare: (value) => (value !== null && value !== undefined ? encryption.encrypt(value) : null),
    consume: (value) => {
      if (!value) return null
      try {
        const decrypted = encryption.decrypt<string>(value)
        return decrypted === null ? value : decrypted
      } catch {
        return value
      }
    },
  })
  declare customerEmail: string | null

  @column({
    prepare: (value) => (value !== null && value !== undefined ? encryption.encrypt(value) : null),
    consume: (value) => {
      if (!value) return null
      try {
        const decrypted = encryption.decrypt<string>(value)
        return decrypted === null ? value : decrypted
      } catch {
        return value
      }
    },
  })
  declare customerPhone: string | null

  @column({
    prepare: (value) => (value !== null && value !== undefined ? encryption.encrypt(value) : null),
    consume: (value) => {
      if (!value) return null
      try {
        const decrypted = encryption.decrypt<string>(value)
        return decrypted === null ? value : decrypted
      } catch {
        return value
      }
    },
  })
  declare shippingAddress: string | null

  @column({ serializeAs: 'shippingCityCode' })
  declare shippingCityCode: string | null

  @column({ serializeAs: 'shippingAddressId' })
  declare shippingAddressId: string | null

  @column({
    prepare: (value) => (value !== null && value !== undefined ? encryption.encrypt(value) : null),
    consume: (value) => {
      if (!value) return null
      try {
        const decrypted = encryption.decrypt<string>(value)
        return decrypted === null ? value : decrypted
      } catch {
        return value
      }
    },
  })
  declare billingAddress: string | null

  @column({ serializeAs: 'isDirectCheckout' })
  declare isDirectCheckout: boolean

  @computed({ serializeAs: 'status' })
  get status(): CustomerOrderStatus | null {
    if (this.latestStatus) {
      return this.latestStatus as CustomerOrderStatus
    }
    if (!this.statusHistory || this.statusHistory.length === 0) return null

    return this.statusHistory.sort((a, b) => b.createdAt!.toMillis() - a.createdAt!.toMillis())[0]
      .status as CustomerOrderStatus
  }

  @computed({ serializeAs: 'trackingId' })
  get trackingId(): string {
    return `ORD-${String(this.trackingIdNumber).padStart(6, '0')}`
  }

  @manyToMany(() => Variation, {
    pivotTable: 'customer_order_items',
    localKey: 'id',
    pivotForeignKey: 'order_id',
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
      'allocated_quantity',
    ],
    pivotTimestamps: true,
  })
  declare variations: ManyToMany<typeof Variation>

  @hasMany(() => CustomerOrderItem, {
    foreignKey: 'orderId',
  })
  declare items: HasMany<typeof CustomerOrderItem>

  @hasMany(() => OrderStatusHistory, {
    foreignKey: 'orderId',
  })
  declare statusHistory: HasMany<typeof OrderStatusHistory>

  @hasMany(() => ReleaseForm, {
    foreignKey: 'orderId',
  })
  declare releaseForms: HasMany<typeof ReleaseForm>

  @hasMany(() => WarehouseReleaseQueue, {
    foreignKey: 'customerOrderTrackingId',
    localKey: 'trackingIdNumber',
  })
  declare queue: HasMany<typeof WarehouseReleaseQueue>

  @belongsTo(() => CustomerCoupon, {
    foreignKey: 'customerCouponId',
  })
  declare customerCoupon: BelongsTo<typeof CustomerCoupon>

  @belongsTo(() => Warehouse)
  declare warehouse: BelongsTo<typeof Warehouse>

  @belongsTo(() => User, {
    foreignKey: 'userId',
  })
  declare customer: BelongsTo<typeof User>

  @hasMany(() => PaymentApproval, {
    foreignKey: 'targetId',
  })
  declare paymentApprovals: HasMany<typeof PaymentApproval>

  @belongsTo(() => User, {
    foreignKey: 'agentId',
  })
  declare agent: BelongsTo<typeof User>
}
