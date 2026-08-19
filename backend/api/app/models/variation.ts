import { DateTime } from 'luxon'
import {
  BaseModel,
  column,
  belongsTo,
  scope,
  manyToMany,
  hasMany,
  computed,
} from '@adonisjs/lucid/orm'
import type { BelongsTo, HasMany, ManyToMany } from '@adonisjs/lucid/types/relations'
import Product from '#models/product'
import Adjustment from '#models/adjustment'
import AttributeValue from '#models/attribute_value'
import File from '#models/file'
import InventoryOrder from '#models/inventory_order'
import PhysicalCountReport from '#models/physical_count_report'
import StockMovement from '#models/stock_movement'
import Warehouse from '#models/warehouse'
import WarehouseStock from '#models/warehouse_stock'
import InventoryOrderItem from '#models/inventory_order_item'
import PhysicalCountVariance from '#models/physical_count_variance'
import CustomerOrder from '#models/customer_order'
import CartItem from '#models/cart_item'
import WarehousePrice from '#models/warehouse_price'
import SupplierStock from '#models/supplier_stock'
import CustomerProductDiscount from '#models/customer_product_discount'

export default class Variation extends BaseModel {
  @column({ isPrimary: true })
  declare id: number

  @column()
  declare productId: number

  @column()
  declare name: string

  @column()
  declare sku: string

  @column()
  declare isAvailable: boolean

  @column({
    consume: (value) => Number.parseFloat(value),
  })
  declare price: number

  @column({
    consume: (value) => Number.parseFloat(value),
  })
  declare buyingPrice: number | null

  @column({
    consume: (value) => Number.parseFloat(value),
  })
  declare srp: number

  @column()
  declare imageId: string | null

  @column()
  declare forReview: boolean

  @column.dateTime({ autoCreate: true, serializeAs: null })
  declare createdAt: DateTime

  @column.dateTime({ autoCreate: true, autoUpdate: true, serializeAs: null })
  declare updatedAt: DateTime

  @column.dateTime({ serializeAs: null })
  public deletedAt?: DateTime | null

  @computed()
  get totalStock(): number {
    if (!this.stocks || this.stocks.length === 0) return 0
    return this.stocks.reduce((sum, s) => sum + (Number(s.good) || 0), 0)
  }

  @computed()
  get maxStockQuantity(): number {
    if (!this.stocks || this.stocks.length === 0) return 0
    return Math.max(...this.stocks.map((s) => Number(s.good) || 0))
  }

  @computed()
  get status(): 'Active' | 'Inactive' {
    if (this.forReview) return 'Inactive'
    if (this.isAvailable) return 'Active'
    // Even if manually toggled off, treat as Active if there is physical stock
    const totalGood = this.stocks
      ? this.stocks.reduce((sum, s) => sum + (Number(s.good) || 0), 0)
      : 0
    return totalGood > 0 ? 'Active' : 'Inactive'
  }

  static ignoreDeleted = scope((query) => {
    query.whereNull('deletedAt')
  })

  static ignoreForReview = scope((query) => {
    query.where('for_review', false)
  })

  static ignoreUnavailable = scope((query) => {
    query.where('isAvailable', true)
  })

  public async softDelete() {
    this.deletedAt = DateTime.now()
    await this.save()
  }

  public async restore() {
    this.deletedAt = null
    await this.save()
  }

  @belongsTo(() => Product)
  declare product: BelongsTo<typeof Product>

  @belongsTo(() => File, {
    foreignKey: 'imageId',
  })
  declare image: BelongsTo<typeof File>

  @manyToMany(() => Adjustment, {
    pivotTable: 'adjustment_items',
    localKey: 'id',
    pivotForeignKey: 'variation_id',
    relatedKey: 'id',
    pivotRelatedForeignKey: 'adjustment_id',
    pivotColumns: ['supply'],
    pivotTimestamps: true,
  })
  declare adjustments: ManyToMany<typeof Adjustment>

  @manyToMany(() => AttributeValue, {
    pivotTable: 'variation_attributes',
    localKey: 'id',
    pivotForeignKey: 'variation_id',
    relatedKey: 'id',
    pivotRelatedForeignKey: 'attribute_value_id',
    pivotTimestamps: {
      createdAt: true,
      updatedAt: false,
    },
  })
  declare attributeValues: ManyToMany<typeof AttributeValue>

  @manyToMany(() => CustomerOrder, {
    pivotTable: 'customer_order_items',
    localKey: 'id',
    pivotForeignKey: 'variation_id',
    relatedKey: 'id',
    pivotRelatedForeignKey: 'customer_order_id',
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
  declare customerOrders: ManyToMany<typeof CustomerOrder>

  @manyToMany(() => InventoryOrder, {
    pivotTable: 'inventory_order_items',
    localKey: 'id',
    pivotForeignKey: 'variation_id',
    relatedKey: 'id',
    pivotRelatedForeignKey: 'inventory_order_id',
    pivotColumns: [
      'supply',
      'expected_amount',
      'received',
      'received_damaged',
      'received_semi_damaged',
    ],
    pivotTimestamps: true,
  })
  declare inventoryOrders: ManyToMany<typeof InventoryOrder>

  @manyToMany(() => PhysicalCountReport, {
    pivotTable: 'physical_count_report_items',
    localKey: 'id',
    pivotForeignKey: 'variation_id',
    relatedKey: 'id',
    pivotRelatedForeignKey: 'report_id',
    pivotColumns: ['supply', 'quantity'],
    pivotTimestamps: true,
  })
  declare physicalReports: ManyToMany<typeof PhysicalCountReport>

  @manyToMany(() => Warehouse, {
    pivotTable: 'warehouse_stocks',
    localKey: 'id',
    pivotForeignKey: 'variation_id',
    relatedKey: 'id',
    pivotRelatedForeignKey: 'warehouse_id',
    pivotColumns: [
      'is_active',
      'critical_level',
      'low_stock_level',
      'reserved',
      'good',
      'semi_damaged',
      'damaged',
    ],
    pivotTimestamps: true,
  })
  declare warehouseStocks: ManyToMany<typeof Warehouse>

  @hasMany(() => WarehouseStock)
  declare stocks: HasMany<typeof WarehouseStock>

  @hasMany(() => Product, {
    foreignKey: 'associatedVariationId',
  })
  declare associatedProduct: HasMany<typeof Product>

  @hasMany(() => StockMovement)
  declare movements: HasMany<typeof StockMovement>

  @hasMany(() => InventoryOrderItem)
  declare inventoryOrderItems: HasMany<typeof InventoryOrderItem>

  @hasMany(() => CartItem)
  declare cartItems: HasMany<typeof CartItem>

  @hasMany(() => PhysicalCountVariance)
  declare variances: HasMany<typeof PhysicalCountVariance>

  @hasMany(() => WarehousePrice)
  declare prices: HasMany<typeof WarehousePrice>

  @hasMany(() => SupplierStock)
  declare supplierStocks: HasMany<typeof SupplierStock>

  @hasMany(() => CustomerProductDiscount, {
    foreignKey: 'variationId',
  })
  declare customerProductDiscounts: HasMany<typeof CustomerProductDiscount>
}
