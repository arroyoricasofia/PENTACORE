import { PurchaseRequisitionItemSchema } from '#database/schema'
import { belongsTo } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import PurchaseRequisition from '#models/purchase_requisition'
import Variation from '#models/variation'

export default class PurchaseRequisitionItem extends PurchaseRequisitionItemSchema {
  @belongsTo(() => PurchaseRequisition)
  declare requisition: BelongsTo<typeof PurchaseRequisition>

  @belongsTo(() => Variation)
  declare variation: BelongsTo<typeof Variation>
}
