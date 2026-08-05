import { DateTime } from 'luxon'
import { BaseModel, column, belongsTo } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import User from '#models/user'
import Warehouse from '#models/warehouse'

export default class WarehouseScope extends BaseModel {
  static tableName = 'warehouse_scopes'

  @column({ columnName: 'user_id' })
  declare userId: string

  @column({ columnName: 'warehouse_id' })
  declare warehouseId: string

  @column()
  declare role: string | null

  @column.dateTime({ columnName: 'expires_at', serializeAs: 'expiresAt' })
  declare expiresAt: DateTime | null

  @column.dateTime({ columnName: 'revoked_at', serializeAs: 'revokedAt' })
  declare revokedAt: DateTime | null

  @column({ columnName: 'assigned_by', serializeAs: 'assignedBy' })
  declare assignedBy: string | null

  @column({ columnName: 'revoked_by', serializeAs: 'revokedBy' })
  declare revokedBy: string | null

  @column.dateTime({ columnName: 'created_at', autoCreate: true, serializeAs: 'createdAt' })
  declare createdAt: DateTime | null

  @column.dateTime({
    columnName: 'updated_at',
    autoCreate: true,
    autoUpdate: true,
    serializeAs: 'updatedAt',
  })
  declare updatedAt: DateTime | null

  @belongsTo(() => User, { foreignKey: 'userId' })
  declare user: BelongsTo<typeof User>

  @belongsTo(() => Warehouse, { foreignKey: 'warehouseId' })
  declare warehouse: BelongsTo<typeof Warehouse>
}
