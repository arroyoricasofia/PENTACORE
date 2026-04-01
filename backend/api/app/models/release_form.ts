import { ReleaseFormSchema } from '#database/schema'
import { belongsTo, hasMany, beforeCreate, column } from '@adonisjs/lucid/orm'
import CustomerOrder from '#models/customer_order'
import type { BelongsTo, HasMany } from '@adonisjs/lucid/types/relations'
import Warehouse from '#models/warehouse'
import ReleaseItem from '#models/release_item'
import User from '#models/user'
import { randomUUID } from 'node:crypto'
import { CustomerOrderReleaseStatus } from '@pentacore/models'

export default class ReleaseForm extends ReleaseFormSchema {
  @column()
  declare status: CustomerOrderReleaseStatus

  @column()
  declare releaseNumber: number

  @column()
  declare releaseName: string

  @column()
  declare pdfPath: string | null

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

  @column({
    prepare: (value) => (value ? JSON.stringify(value) : null),
    consume: (value) => (typeof value === 'string' ? JSON.parse(value) : value),
  })
  declare images: any | null

  @hasMany(() => ReleaseItem)
  declare items: HasMany<typeof ReleaseItem>
}
