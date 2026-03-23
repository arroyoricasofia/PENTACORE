import { ReleaseFormSchema } from '#database/schema'
import { belongsTo, hasMany } from '@adonisjs/lucid/orm'
import CustomerOrder from '#models/customer_order'
import type { BelongsTo, HasMany } from '@adonisjs/lucid/types/relations'
import Warehouse from '#models/warehouse'
import ReleaseItem from '#models/release_item'
import User from '#models/user'

export default class ReleaseForm extends ReleaseFormSchema {
  @belongsTo(() => CustomerOrder, {
    foreignKey: 'order_id',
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

  @hasMany(() => ReleaseItem)
  declare items: HasMany<typeof ReleaseItem>
}
