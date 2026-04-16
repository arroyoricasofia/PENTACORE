import { DateTime } from 'luxon'
import { BaseModel, beforeCreate, column, belongsTo } from '@adonisjs/lucid/orm'
import { randomUUID } from 'node:crypto'
import { PaymentApprovalStatus, PaymentApprovalType } from '@pentacore/models'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import User from '#models/user'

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
  declare requestedByUserId: string | null

  @column()
  declare decidedByUserId: string | null

  @column.dateTime()
  declare decidedAt: DateTime | null

  @column()
  declare decisionNote: string | null

  @column()
  declare metadata: Record<string, unknown> | null

  @column.dateTime({ autoCreate: true, serializeAs: 'createdAt' })
  declare createdAt: DateTime

  @column.dateTime({ autoCreate: true, autoUpdate: true, serializeAs: 'updatedAt' })
  declare updatedAt: DateTime

  @belongsTo(() => User, {
    foreignKey: 'requestedByUserId',
  })
  declare requestedBy: BelongsTo<typeof User>

  @belongsTo(() => User, {
    foreignKey: 'decidedByUserId',
  })
  declare decidedBy: BelongsTo<typeof User>

  @beforeCreate()
  static assignUuid(paymentApproval: PaymentApproval) {
    paymentApproval.id = randomUUID()
  }
}
