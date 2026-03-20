import { CartItemSchema } from '#database/schema'
import { belongsTo } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import Variation from '#models/variation'
import User from '#models/user'

export default class CartItem extends CartItemSchema {
  @belongsTo(() => Variation)
  declare variation: BelongsTo<typeof Variation>

  @belongsTo(() => User)
  declare customer: BelongsTo<typeof User>
}
