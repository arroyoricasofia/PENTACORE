import { BaseModel, beforeCreate, belongsTo, column } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import { ProviderName } from '@pentacore/models'
import { DateTime } from 'luxon'
import { randomUUID } from 'node:crypto'
import User from './user.js'

export default class OAuthProvider extends BaseModel {
  static selfAssignPrimaryKey = true

  @column({ isPrimary: true })
  declare id: string

  @column()
  declare userId: string

  @column()
  declare userProviderId: string

  @column()
  declare providerName: ProviderName

  @column()
  declare isEmailVerified: boolean

  @column()
  declare name: string | null

  @column()
  declare avatarUrl: string | null

  @column()
  declare accessToken: string

  @column()
  declare refreshToken: string | null

  @column.dateTime()
  declare revokedAt: DateTime | null

  @column.dateTime()
  declare expiresAt: DateTime | null

  @column.dateTime({ autoCreate: true, serializeAs: null })
  declare createdAt: DateTime

  @column.dateTime({ autoCreate: true, autoUpdate: true, serializeAs: null })
  declare updatedAt: DateTime

  @belongsTo(() => User)
  declare user: BelongsTo<typeof User>

  @beforeCreate()
  static assignUuid(oAuthProvider: OAuthProvider) {
    oAuthProvider.id = randomUUID()
  }
}
