import { withAuthFinder } from '@adonisjs/auth/mixins/lucid'
import encryption from '@adonisjs/core/services/encryption'
import { compose } from '@adonisjs/core/helpers'
import hash from '@adonisjs/core/services/hash'
import {
  BaseModel,
  beforeCreate,
  beforeSave,
  column,
  computed,
  hasMany,
  hasOne,
  manyToMany,
  scope,
} from '@adonisjs/lucid/orm'
import { isValidPhoneNumber } from '@pentacore/validators'
import type { HasMany, HasOne, ManyToMany } from '@adonisjs/lucid/types/relations'
import { DateTime } from 'luxon'
import { randomUUID } from 'node:crypto'
import { UserType, WarehouseScope, CustomerProductDiscountStatus } from '@pentacore/models'
import OAuthProvider from './o_auth_provider.js'
import Role from '#models/role'
import Warehouse from '#models/warehouse'
import Address from '#models/address'
import Adjustment from '#models/adjustment'
import CustomerProfile from '#models/customer_profile'
import PhysicalCountReport from '#models/physical_count_report'
import InventoryOrder from '#models/inventory_order'
import { DbRememberMeTokensProvider } from '@adonisjs/auth/session'
import { normalize } from '@pentacore/utils'
import Coupon from '#models/coupon'
import ReleaseForm from '#models/release_form'
import CartItem from '#models/cart_item'
import CustomerSocial from '#models/customer_social'
import db from '@adonisjs/lucid/services/db'
import CustomerOrder from '#models/customer_order'
import UserRole from '#models/user_role'
import CustomerProductDiscount from '#models/customer_product_discount'
import WarehouseScopeModel from '#models/warehouse_scope'
import PinnedConversation from '#models/pinned_conversation'
const AuthFinder = withAuthFinder(() => hash.use('scrypt'), {
  uids: ['email'],
  passwordColumnName: 'password',
})

export default class User extends compose(BaseModel, AuthFinder) {
  static selfAssignPrimaryKey = true

  @beforeSave()
  static validateContact(user: User) {
    if (user.contactNo && !isValidPhoneNumber(user.contactNo)) {
      throw new Error('Invalid phone number format for user')
    }
  }

  @column({ isPrimary: true })
  declare id: string

  @column()
  declare email: string

  @column({ serializeAs: null })
  declare password: string | null

  @column({ serializeAs: 'isEmailVerified' })
  declare isEmailVerified: boolean

  @column.dateTime({ serializeAs: 'emailVerifiedAt' })
  declare emailVerifiedAt: DateTime | null

  @column({ columnName: 'user_type', serializeAs: 'userType' })
  declare userType: UserType

  @column({ serializeAs: 'firstName' })
  declare firstName: string

  @column({ serializeAs: 'lastName' })
  declare lastName: string

  @column({ serializeAs: 'normalizedUsername' })
  declare normalizedUsername: string

  @column({ serializeAs: 'contactNo' })
  declare contactNo: string | null

  @column({ columnName: 'warehouse_scope', serializeAs: 'warehouseScope' })
  declare warehouseScope: WarehouseScope | null

  @column({ columnName: 'is_active' })
  declare isActive: boolean

  @column.dateTime({ serializeAs: 'lastLoginAt' })
  declare lastLoginAt: DateTime | null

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
  declare twoFactorSecret: string | null

  @column()
  declare twoFactorRecoveryCodes: string | null

  @column.dateTime()
  declare twoFactorConfirmedAt: DateTime | null

  @computed()
  get isTwoFactorEnabled() {
    return this.twoFactorConfirmedAt !== null
  }

  @computed()
  get ordersCount(): number {
    return Number(this.$extras.ordersCount ?? 0)
  }

  @computed()
  get lastOrderAt(): string | null {
    const value = this.$extras.lastOrderAt ?? this.$extras.last_order_at
    return value
      ? DateTime.fromJSDate(value instanceof Date ? value : new Date(value))
          .toUTC()
          .toISO()
      : null
  }

  @computed()
  get isInactive(): boolean {
    if (!this.lastOrderAt) return true
    return DateTime.fromISO(this.lastOrderAt) < DateTime.utc().minus({ days: 14 })
  }

  @computed()
  get inactivityReason(): 'no_orders_ever' | 'no_order_in_last_14_days' | null {
    if (!this.lastOrderAt) return 'no_orders_ever'
    return this.isInactive ? 'no_order_in_last_14_days' : null
  }

  @computed()
  get pendingDiscountsCount(): number {
    const value = this.$extras.pendingDiscountsCount ?? this.$extras.pending_discounts_count
    if (value !== undefined && value !== null) {
      return Number(value)
    }
    if (this.customerProductDiscounts && this.customerProductDiscounts.length > 0) {
      return this.customerProductDiscounts.filter(
        (d) =>
          d.status === CustomerProductDiscountStatus.PENDING ||
          d.status === CustomerProductDiscountStatus.PENDING_ADJUSTMENT
      ).length
    }
    return 0
  }

  @column.dateTime({ autoCreate: true, serializeAs: 'createdAt' })
  declare createdAt: DateTime

  @column.dateTime({ autoCreate: true, autoUpdate: true, serializeAs: 'updatedAt' })
  declare updatedAt: DateTime

  @computed()
  public get warehouseAccess() {
    if (!this.warehouses) return []
    return this.warehouses.map((w) => w.id)
  }

  @column.dateTime({ serializeAs: null })
  public deletedAt?: DateTime | null

  @column()
  declare passwordResetToken: string | null

  @column.dateTime()
  declare passwordResetTokenExpiresAt: DateTime | null

  @column({ serializeAs: null })
  declare emailVerificationToken: string | null

  @column.dateTime({ serializeAs: null })
  declare emailVerificationTokenExpiresAt: DateTime | null

  static ignoreDeleted = scope((query) => {
    query.whereNull('deletedAt')
  })

  static ignoreInactive = scope((query) => {
    query.where('isActive', true)
  })

  static ignoreRoot = scope((query) => {
    query.whereNot('userType', UserType.ROOT)
  })

  public async softDelete() {
    this.deletedAt = DateTime.now()
    await this.save()
  }

  public async restore() {
    this.deletedAt = null
    await this.save()
  }

  @hasMany(() => OAuthProvider)
  declare providers: HasMany<typeof OAuthProvider>

  @beforeCreate()
  static assignUuid(user: User) {
    user.id = randomUUID()
  }

  @beforeCreate()
  static assignNormalizedName(user: User) {
    user.normalizedUsername = normalize(user.firstName, user.lastName)
  }

  public async getMaxRoleRank(): Promise<number> {
    if (this.userType === UserType.ROOT) return 1000
    if (this.userType === UserType.SYSTEM_ADMIN) return 999

    const now = DateTime.utc().toSQL()!
    const result = await db
      .from('roles')
      .join('user_roles', 'roles.id', 'user_roles.role_id')
      .where('user_roles.user_id', this.id)
      .whereNull('user_roles.revoked_at')
      .where('user_roles.starts_at', '<=', now)
      .where((q) => q.whereNull('user_roles.expires_at').orWhere('user_roles.expires_at', '>', now))
      .max('roles.rank as max_rank')
      .first()

    return Number(result?.max_rank ?? 0)
  }

  @manyToMany(() => Role, {
    pivotTable: 'user_roles',
    localKey: 'id',
    pivotForeignKey: 'user_id',
    relatedKey: 'id',
    pivotRelatedForeignKey: 'role_id',
    pivotTimestamps: true,
    onQuery: (query) => {
      const now = DateTime.utc().toSQL()!
      query
        .whereNull('user_roles.revoked_at')
        .where('user_roles.starts_at', '<=', now)
        .where((q) =>
          q.whereNull('user_roles.expires_at').orWhere('user_roles.expires_at', '>', now)
        )
    },
  })
  declare roles: ManyToMany<typeof Role>

  @hasMany(() => UserRole, { foreignKey: 'userId' })
  declare roleAssignments: HasMany<typeof UserRole>

  @manyToMany(() => Coupon, {
    pivotTable: 'customer_coupons',
    localKey: 'id',
    pivotForeignKey: 'customer_id',
    relatedKey: 'id',
    pivotRelatedForeignKey: 'coupon_id',
    pivotTimestamps: true,
  })
  declare coupons: ManyToMany<typeof Coupon>

  @manyToMany(() => Warehouse, {
    pivotTable: 'warehouse_scopes',
    localKey: 'id',
    pivotForeignKey: 'user_id',
    relatedKey: 'id',
    pivotRelatedForeignKey: 'warehouse_id',
    pivotColumns: ['expires_at', 'revoked_at', 'assigned_by', 'revoked_by'],
    pivotTimestamps: {
      createdAt: true,
      updatedAt: false,
    },
  })
  declare warehouses: ManyToMany<typeof Warehouse>

  @hasMany(() => WarehouseScopeModel, { foreignKey: 'userId' })
  declare warehouseScopes: HasMany<typeof WarehouseScopeModel>

  // @manyToMany(() => Address, {
  //   pivotTable: 'user_addresses',
  //   localKey: 'id',
  //   pivotForeignKey: 'user_id',
  //   relatedKey: 'id',
  //   pivotRelatedForeignKey: 'address_id',
  //   pivotColumns: ['address_type'],
  //   pivotTimestamps: {
  //     createdAt: true,
  //     updatedAt: false,
  //   },
  // })
  // declare addresses: ManyToMany<typeof Address>

  @manyToMany(() => InventoryOrder, {
    pivotTable: 'inventory_order_staff',
    localKey: 'id',
    pivotForeignKey: 'user_id',
    relatedKey: 'id',
    pivotRelatedForeignKey: 'inventory_order_id',
    pivotTimestamps: {
      createdAt: true,
      updatedAt: false,
    },
  })
  declare inventoryOrders: ManyToMany<typeof InventoryOrder>

  @hasMany(() => Adjustment, {
    foreignKey: 'warehouseSupervisor',
  })
  declare supervisedAdjustments: HasMany<typeof Adjustment>

  @hasMany(() => Address)
  declare addresses: HasMany<typeof Address>

  @hasMany(() => Adjustment, {
    foreignKey: 'authorId',
  })
  declare completedAdjustments: HasMany<typeof Adjustment>

  @hasMany(() => Adjustment, {
    foreignKey: 'createdBy',
  })
  declare createdAdjustments: HasMany<typeof Adjustment>

  @hasMany(() => PhysicalCountReport, {
    foreignKey: 'createdBy',
  })
  declare createdPhysicalCountReports: HasMany<typeof PhysicalCountReport>

  @hasMany(() => PhysicalCountReport, {
    foreignKey: 'countedBy',
  })
  declare countedPhysicalCountReports: HasMany<typeof PhysicalCountReport>

  @hasOne(() => CustomerProfile)
  declare customerProfile: HasOne<typeof CustomerProfile>

  @hasMany(() => InventoryOrder, {
    foreignKey: 'createdBy',
  })
  declare createdInventoryOrders: HasMany<typeof InventoryOrder>

  @hasMany(() => ReleaseForm, {
    foreignKey: 'releasedBy',
  })
  declare releaseForms: HasMany<typeof ReleaseForm>

  @hasMany(() => CartItem)
  declare cartItems: HasMany<typeof CartItem>

  @hasMany(() => InventoryOrder, {
    foreignKey: 'verifiedBy',
  })
  declare verifiedInventoryOrders: HasMany<typeof InventoryOrder>

  @hasMany(() => CustomerSocial)
  declare customerSocials: HasMany<typeof CustomerSocial>

  @hasMany(() => CustomerOrder, {
    foreignKey: 'userId',
  })
  declare customerOrders: HasMany<typeof CustomerOrder>

  @hasMany(() => CustomerOrder, {
    foreignKey: 'agentId',
  })
  declare agentOrders: HasMany<typeof CustomerOrder>

  @hasMany(() => CustomerProductDiscount, {
    foreignKey: 'userId',
  })
  declare customerProductDiscounts: HasMany<typeof CustomerProductDiscount>

  @hasMany(() => PinnedConversation, {
    foreignKey: 'userId',
  })
  declare pinnedConversations: HasMany<typeof PinnedConversation>

  static rememberMeTokens = DbRememberMeTokensProvider.forModel(User)
}
