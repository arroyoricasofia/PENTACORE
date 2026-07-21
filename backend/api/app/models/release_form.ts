import { ReleaseFormSchema } from '#database/schema'
import { belongsTo, hasMany, beforeCreate, column, computed } from '@adonisjs/lucid/orm'
import CustomerOrder from '#models/customer_order'
import type { BelongsTo, HasMany } from '@adonisjs/lucid/types/relations'
import Warehouse from '#models/warehouse'
import ReleaseItem from '#models/release_item'
import User from '#models/user'
import File from '#models/file'
import { randomUUID } from 'node:crypto'
import { CustomerOrderReleaseStatus, FileType } from '@pentacore/models'

export default class ReleaseForm extends ReleaseFormSchema {
  @column()
  declare status: CustomerOrderReleaseStatus

  @column()
  declare releaseNumber: number

  @column()
  declare releaseName: string

  @beforeCreate()
  static assignUuid(releaseForm: ReleaseForm) {
    if (!releaseForm.id) {
      releaseForm.id = randomUUID()
    }
  }

  @belongsTo(() => CustomerOrder, {
    foreignKey: 'orderId',
  })
  declare customerOrder: BelongsTo<typeof CustomerOrder>

  @belongsTo(() => Warehouse)
  declare warehouse: BelongsTo<typeof Warehouse>

  @belongsTo(() => User, {
    foreignKey: 'releasedBy',
  })
  declare releaser: BelongsTo<typeof User>

  @belongsTo(() => User, {
    foreignKey: 'checkedBy',
  })
  declare checker: BelongsTo<typeof User>

  @hasMany(() => File, {
    foreignKey: 'resourceId',
    onQuery: (query) =>
      query
        .where('resourceType', 'release_form')
        .where('fileType', FileType.IMAGE)
        .orderBy('createdAt', 'asc'),
  })
  declare imagesRelation: HasMany<typeof File>

  @hasMany(() => File, {
    foreignKey: 'resourceId',
    onQuery: (query) =>
      query
        .where('resourceType', 'release_form')
        .where('fileType', FileType.VIDEO)
        .orderBy('createdAt', 'asc'),
  })
  declare videosRelation: HasMany<typeof File>

  @computed()
  // @ts-ignore
  get images(): any[] {
    if (!this.imagesRelation) return []
    return this.imagesRelation.map((file) => ({
      id: file.id,
      url: file.url,
      order: file.sortOrder ?? 0,
    }))
  }

  @hasMany(() => ReleaseItem)
  declare items: HasMany<typeof ReleaseItem>
}
