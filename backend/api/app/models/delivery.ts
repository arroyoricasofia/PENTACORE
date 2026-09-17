import { DeliverySchema } from '#database/schema'
import { belongsTo, hasMany, column, computed } from '@adonisjs/lucid/orm'
import type { BelongsTo, HasMany } from '@adonisjs/lucid/types/relations'
import ReleaseForm from '#models/release_form'
import File from '#models/file'
import { DeliveryStatus, FileResourceType, FileType } from '@pentacore/models'

export default class Delivery extends DeliverySchema {
  @column()
  declare status: DeliveryStatus

  @belongsTo(() => ReleaseForm, {
    foreignKey: 'releaseId',
  })
  declare releaseForm: BelongsTo<typeof ReleaseForm>

  @hasMany(() => File, {
    foreignKey: 'resourceId',
    onQuery: (query) =>
      query
        .where('resourceType', FileResourceType.DELIVERY_RECEIPT)
        .where('fileType', FileType.IMAGE)
        .orderBy('created_at', 'asc'),
  })
  declare imagesRelation: HasMany<typeof File>

  @hasMany(() => File, {
    foreignKey: 'resourceId',
    onQuery: (query) =>
      query
        .where('resourceType', FileResourceType.DELIVERY_RECEIPT)
        .where('fileType', FileType.VIDEO)
        .orderBy('created_at', 'asc'),
  })
  declare videosRelation: HasMany<typeof File>

  @computed()
  get images(): any[] {
    if (!this.imagesRelation) return []
    return this.imagesRelation.map((file) => ({
      id: file.id,
      url: file.url,
      order: file.sortOrder ?? 0,
    }))
  }

  @computed()
  get videos(): any[] {
    if (!this.videosRelation) return []
    return this.videosRelation.map((file) => ({
      id: file.id,
      url: file.url,
      order: file.sortOrder ?? 0,
    }))
  }
}
