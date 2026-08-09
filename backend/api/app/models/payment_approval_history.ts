import { DateTime } from 'luxon'
import { BaseModel, belongsTo, column } from '@adonisjs/lucid/orm'
import { PaymentApprovalStatus } from '@pentacore/models'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import PaymentApproval from '#models/payment_approval'
import User from '#models/user'

export default class PaymentApprovalHistory extends BaseModel {
  static tableName = 'payment_approval_histories'

  @column({ isPrimary: true })
  declare id: number

  @column()
  declare approvalId: string

  @column()
  declare status: PaymentApprovalStatus

  @column()
  declare decidedByUserId: string | null

  @column.dateTime()
  declare decidedAt: DateTime | null

  @column()
  declare decisionNote: string | null

  @column()
  declare proofUrl: string | null

  @column.dateTime({ autoCreate: true, serializeAs: 'createdAt' })
  declare createdAt: DateTime

  @belongsTo(() => PaymentApproval, {
    foreignKey: 'approvalId',
  })
  declare approval: BelongsTo<typeof PaymentApproval>

  @belongsTo(() => User, {
    foreignKey: 'decidedByUserId',
  })
  declare decidedBy: BelongsTo<typeof User>
}
