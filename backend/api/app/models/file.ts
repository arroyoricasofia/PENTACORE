import { BaseModel, column, belongsTo, beforeCreate, computed } from '@adonisjs/lucid/orm'
import { DateTime } from 'luxon'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import User from '#models/user'
import { FileResourceType, FileType } from '@pentacore/models'
import { randomUUID } from 'node:crypto'

export default class File extends BaseModel {
  static selfAssignPrimaryKey = true

  @column({ isPrimary: true })
  declare id: string

  @column()
  declare resourceType: FileResourceType

  @column({
    consume: (value) => {
      if (value === null || value === undefined) return null
      const num = Number(value)
      return !Number.isNaN(num) && String(num) === value ? num : value
    },
  })
  declare resourceId: string | number | null

  @column()
  declare fileType: FileType

  @column()
  declare url: string

  @column()
  declare disk: string | null

  @column()
  declare key: string | null

  @column()
  declare originalFilename: string | null

  @column()
  declare size: number | null

  @column()
  declare checksum: string | null

  @column()
  declare mimeType: string | null

  @column()
  declare uploadedBy: string | null

  @column()
  declare sortOrder: number | null

  @column()
  declare isDefault: boolean | null

  @column.dateTime({ autoCreate: true })
  declare createdAt: DateTime

  @column.dateTime({ autoCreate: true, autoUpdate: true })
  declare updatedAt: DateTime

  @beforeCreate()
  static assignUuid(file: File) {
    if (!file.id) {
      file.id = randomUUID()
    }
  }

  @belongsTo(() => User, {
    foreignKey: 'uploadedBy',
  })
  declare uploader: BelongsTo<typeof User>

  @computed()
  get imageUrl(): string {
    return this.url
  }

  @computed()
  get order(): number {
    return this.sortOrder ?? 0
  }

  @computed()
  get productId(): number | null {
    return this.resourceType === 'product' && this.resourceId ? Number(this.resourceId) : null
  }
}
