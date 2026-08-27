import { DateTime } from 'luxon'
import {
  BaseModel,
  column,
  belongsTo,
  scope,
  manyToMany,
  hasMany,
  beforeCreate,
} from '@adonisjs/lucid/orm'
import type { BelongsTo, HasMany, ManyToMany } from '@adonisjs/lucid/types/relations'
import Address from '#models/address'
import User from '#models/user'
import Adjustment from '#models/adjustment'
import TransferOrder from '#models/transfer_order'
import { randomUUID } from 'node:crypto'
import StockMovement from '#models/stock_movement'
import PhysicalCountReport from '#models/physical_count_report'
import InventoryOrder from '#models/inventory_order'
import Variation from '#models/variation'
import WarehouseStock from '#models/warehouse_stock'
import ReleaseForm from '#models/release_form'
import CustomerOrder from '#models/customer_order'
import WarehousePrice from '#models/warehouse_price'
import ShippingRate from '#models/shipping_rate'

export default class Warehouse extends BaseModel {
  static selfAssignPrimaryKey = true

  @column({ isPrimary: true })
  declare id: string

  @column()
  declare storeId: string | null

  @column()
  declare name: string

  @column()
  declare addressId: string

  @column()
  declare isActive: boolean

  @column()
  declare isDefault: boolean

  @column.dateTime({ autoCreate: true, serializeAs: null })
  declare createdAt: DateTime

  @column.dateTime({ autoCreate: true, autoUpdate: true, serializeAs: null })
  declare updatedAt: DateTime

  @column.dateTime({ serializeAs: null })
  public deletedAt?: DateTime | null

  @beforeCreate()
  static assignUuid(warehouse: Warehouse) {
    if (!warehouse.id) {
      warehouse.id = randomUUID()
    }
  }

  static ignoreDeleted = scope((query) => {
    query.whereNull('deletedAt')
  })

  public async softDelete() {
    this.deletedAt = DateTime.now()
    await this.save()
  }

  public async restore() {
    this.deletedAt = null
    await this.save()
  }

  @belongsTo(() => Address)
  declare address: BelongsTo<typeof Address>

  @manyToMany(() => User, {
    pivotTable: 'warehouse_scopes',
    localKey: 'id',
    pivotForeignKey: 'warehouse_id',
    relatedKey: 'id',
    pivotRelatedForeignKey: 'user_id',
    pivotColumns: [
      'role',
      'created_at',
      'updated_at',
      'expires_at',
      'revoked_at',
      'assigned_by',
      'revoked_by',
    ],
    pivotTimestamps: {
      createdAt: true,
      updatedAt: false,
    },
  })
  declare users: ManyToMany<typeof User>

  @manyToMany(() => Variation, {
    pivotTable: 'warehouse_stocks',
    localKey: 'id',
    pivotForeignKey: 'warehouse_id',
    relatedKey: 'id',
    pivotRelatedForeignKey: 'variation_id',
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
  declare variationStocks: ManyToMany<typeof Variation>

  @hasMany(() => WarehouseStock)
  declare stocks: HasMany<typeof WarehouseStock>

  @hasMany(() => Adjustment)
  declare adjustments: HasMany<typeof Adjustment>

  @hasMany(() => WarehouseStock)
  declare inventories: HasMany<typeof WarehouseStock>

  @hasMany(() => TransferOrder, {
    foreignKey: 'fromWarehouseId',
  })
  declare sentTransfers: HasMany<typeof TransferOrder>

  @hasMany(() => StockMovement)
  declare movements: HasMany<typeof StockMovement>

  @hasMany(() => InventoryOrder)
  declare inventoryOrders: HasMany<typeof InventoryOrder>

  @hasMany(() => CustomerOrder)
  declare customerOrders: HasMany<typeof CustomerOrder>

  @hasMany(() => ReleaseForm)
  declare releaseForms: HasMany<typeof ReleaseForm>

  @hasMany(() => PhysicalCountReport)
  declare physicalCountReports: HasMany<typeof PhysicalCountReport>

  @hasMany(() => WarehousePrice)
  declare prices: HasMany<typeof WarehousePrice>

  @hasMany(() => ShippingRate, { foreignKey: 'warehouseId' })
  declare shippingRates: HasMany<typeof ShippingRate>
}
