// app/models/user_login.ts
import { BaseModel, column, belongsTo, beforeCreate } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import User from '#models/user'
import { DateTime } from 'luxon'
import { randomUUID } from 'node:crypto'

export default class UserLogin extends BaseModel {
  static selfAssignPrimaryKey = true

  @column({ isPrimary: true })
  declare id: string

  @column()
  declare userId: string | null

  @column()
  declare status: 'success' | 'failed' | 'blocked' | 'mfa_challenged'

  @column()
  declare failureReason: string | null

  @column()
  declare ipAddress: string

  @column()
  declare userAgent: string | null

  @column()
  declare deviceFingerprint: string | null

  @column()
  declare isNewIp: boolean

  @column()
  declare isNewDevice: boolean

  @column()
  declare sessionId: string | null

  @column.dateTime({ autoCreate: true })
  declare createdAt: DateTime

  @beforeCreate()
  static assignUuid(userLogin: UserLogin) {
    if (!userLogin.id) {
      userLogin.id = randomUUID()
    }
  }

  @belongsTo(() => User)
  declare user: BelongsTo<typeof User>
}
