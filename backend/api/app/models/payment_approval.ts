import { DateTime } from 'luxon'
import { BaseModel, beforeCreate, column, belongsTo, hasMany, hasOne } from '@adonisjs/lucid/orm'
import encryption from '@adonisjs/core/services/encryption'
import { randomUUID } from 'node:crypto'
import {
  PaymentApprovalStatus,
  PaymentApprovalType,
  PaymentChannel,
  PaymentDestination,
} from '@pentacore/models'
import type { BelongsTo, HasMany, HasOne } from '@adonisjs/lucid/types/relations'
import User from '#models/user'
import PaymentApprovalHistory from '#models/payment_approval_history'
import CustomerOrder from '#models/customer_order'

export default class PaymentApproval extends BaseModel {
  static tableName = 'payment_approvals'
  static selfAssignPrimaryKey = true

  @column({ isPrimary: true })
  declare id: string

  @column()
  declare targetType: PaymentApprovalType

  @column()
  declare targetId: string

  @column()
  declare status: PaymentApprovalStatus

  @column()
  declare channel: PaymentChannel

  @column()
  declare destination: PaymentDestination

  @column()
  declare requestedByUserId: string | null

  @column()
  declare amount: number | null

  @column()
  declare paymentMethod: string | null

  @column()
  declare source: string | null

  @column({
    prepare: (value) => (value ? encryption.encrypt(value) : null),
    consume: (value) => {
      if (!value) return null
      try {
        return encryption.decrypt<string>(value) ?? value
      } catch {
        return value
      }
    },
  })
  declare xenditPaymentId: string | null

  @column({
    prepare: (value) => (value ? encryption.encrypt(value) : null),
    consume: (value) => {
      if (!value) return null
      try {
        return encryption.decrypt<string>(value) ?? value
      } catch {
        return value
      }
    },
  })
  declare xenditReferenceId: string | null

  @column.dateTime({ autoCreate: true, serializeAs: 'createdAt' })
  declare createdAt: DateTime

  @column.dateTime({ autoCreate: true, autoUpdate: true, serializeAs: 'updatedAt' })
  declare updatedAt: DateTime

  @belongsTo(() => User, {
    foreignKey: 'requestedByUserId',
  })
  declare requestedBy: BelongsTo<typeof User>

  @hasMany(() => PaymentApprovalHistory, {
    foreignKey: 'approvalId',
  })
  declare histories: HasMany<typeof PaymentApprovalHistory>

  @hasOne(() => PaymentApprovalHistory, {
    foreignKey: 'approvalId',
  })
  declare currentStatus: HasOne<typeof PaymentApprovalHistory>

  declare customerOrder?: CustomerOrder | null

  @beforeCreate()
  static assignUuid(paymentApproval: PaymentApproval) {
    paymentApproval.id = randomUUID()
  }
}
