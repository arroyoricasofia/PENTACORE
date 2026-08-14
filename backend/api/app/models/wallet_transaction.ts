import { DateTime } from 'luxon'
import { BaseModel, beforeCreate, belongsTo, column, computed } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import { WalletTransactionType } from '@pentacore/models'
import { randomUUID } from 'node:crypto'
import User from '#models/user'

export default class WalletTransaction extends BaseModel {
  static selfAssignPrimaryKey = true

  @column({ isPrimary: true })
  declare id: string

  @column()
  declare userId: string

  @column()
  declare type: WalletTransactionType

  @column()
  declare requestedAmount: number

  @column()
  declare approvedAmount: number

  @computed()
  get amount(): number {
    return Number(this.approvedAmount ?? this.requestedAmount ?? 0)
  }

  @column()
  declare balanceAfter: number

  @column()
  declare referenceId: string | null

  @column()
  declare description: string | null

  @column.dateTime({ autoCreate: true, serializeAs: 'createdAt' })
  declare createdAt: DateTime

  @column.dateTime({ autoCreate: true, autoUpdate: true, serializeAs: 'updatedAt' })
  declare updatedAt: DateTime

  @beforeCreate()
  static assignUuid(transaction: WalletTransaction) {
    transaction.id = randomUUID()
  }

  @belongsTo(() => User)
  declare user: BelongsTo<typeof User>
}
