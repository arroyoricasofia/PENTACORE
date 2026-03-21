import { ReleaseItemSchema } from '#database/schema'
import { belongsTo } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import ReleaseForm from '#models/release_form'
import Variation from '#models/variation'

export default class ReleaseItem extends ReleaseItemSchema {
  @belongsTo(() => ReleaseForm, {
    foreignKey: 'release_id',
  })
  declare customerOrder: BelongsTo<typeof ReleaseForm>

  @belongsTo(() => Variation)
  declare variation: BelongsTo<typeof Variation>
}
