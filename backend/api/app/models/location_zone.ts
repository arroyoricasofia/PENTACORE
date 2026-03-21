import { LocationZoneSchema } from '#database/schema'
import { belongsTo } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import ShippingZone from '#models/shipping_zone'

export default class LocationZone extends LocationZoneSchema {
  @belongsTo(() => ShippingZone)
  declare shippingZone: BelongsTo<typeof ShippingZone>
}
