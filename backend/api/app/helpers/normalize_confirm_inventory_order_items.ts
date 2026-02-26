import { type ConfirmInventoryOrderItem, type NormalizedConfirmItem } from '@pentacore/validators'
import { type TransactionClientContract } from '@adonisjs/lucid/types/database'
import { ReceivingType } from '@pentacore/models'
import InventoryOrderItem from '#models/inventory_order_item'

export async function normalizeConfirmItems(
  items: ConfirmInventoryOrderItem[],
  trx?: TransactionClientContract
): Promise<NormalizedConfirmItem[]> {
  const normalizedItems: NormalizedConfirmItem[] = []

  const expectedItems = items.filter(
    (item): item is Extract<ConfirmInventoryOrderItem, { receivingType: ReceivingType.EXPECTED }> =>
      item.receivingType === ReceivingType.EXPECTED
  )

  const itemIds = expectedItems.map((item) => item.itemId)

  const inventoryItems =
    itemIds.length > 0
      ? await InventoryOrderItem.query({ client: trx })
          .whereIn('id', itemIds)
          .select('id', 'variationId')
      : []

  const itemIdToVariationId = new Map(inventoryItems.map((item) => [item.id, item.variationId]))

  for (const item of items) {
    const variationId =
      item.receivingType === ReceivingType.EXPECTED
        ? itemIdToVariationId.get(item.itemId)!
        : item.variationId

    normalizedItems.push({
      variationId,
      receivedGood: item.receivedGood,
      receivedDamaged: item.receivedDamaged,
      receivedSemiDamaged: item.receivedSemiDamaged,
    })
  }

  return normalizedItems
}
