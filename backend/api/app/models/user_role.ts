import { DateTime } from 'luxon'
import { BaseModel, beforeCreate, column, belongsTo, computed } from '@adonisjs/lucid/orm'
import { randomUUID } from 'node:crypto'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import User from '#models/user'
import Role from '#models/role'

export default class UserRole extends BaseModel {
  static tableName = 'user_roles'
  static selfAssignPrimaryKey = true

  @column({ isPrimary: true })
  declare id: string

  @column()
  declare userId: string

  @column()
  declare roleId: number

  @column()
  declare baselineRoleId: number | null

  @column()
  declare assignedBy: string | null

  @column.dateTime({ autoCreate: true })
  declare startsAt: DateTime

  @column.dateTime()
  declare expiresAt: DateTime | null

  @column()
  declare reason: string | null

  @column.dateTime()
  declare revokedAt: DateTime | null

  @column()
  declare revokedBy: string | null

  @column()
  declare revocationReason: string | null

  @column.dateTime()
  declare expiringNotificationSentAt: DateTime | null

  @column.dateTime()
  declare expiredNotificationSentAt: DateTime | null

  @column.dateTime({ autoCreate: true, serializeAs: 'createdAt' })
  declare createdAt: DateTime

  @column.dateTime({ autoCreate: true, autoUpdate: true, serializeAs: 'updatedAt' })
  declare updatedAt: DateTime

  @computed()
  get status(): 'active' | 'expired' | 'revoked' {
    if (this.revokedAt) return 'revoked'
    if (this.expiresAt && this.expiresAt <= DateTime.utc()) return 'expired'
    return 'active'
  }

  @belongsTo(() => User, { foreignKey: 'userId' })
  declare user: BelongsTo<typeof User>

  @belongsTo(() => Role, { foreignKey: 'roleId' })
  declare role: BelongsTo<typeof Role>

  @belongsTo(() => Role, { foreignKey: 'baselineRoleId' })
  declare baselineRole: BelongsTo<typeof Role>

  @belongsTo(() => User, { foreignKey: 'assignedBy' })
  declare assigner: BelongsTo<typeof User>

  @belongsTo(() => User, { foreignKey: 'revokedBy' })
  declare revoker: BelongsTo<typeof User>

  @beforeCreate()
  static assignUuid(userRole: UserRole) {
    if (!userRole.id) {
      userRole.id = randomUUID()
    }
  }
}
