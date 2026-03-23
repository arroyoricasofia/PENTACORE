import logger from '@adonisjs/core/services/logger'
import { type AddCartItemsRequest } from '@pentacore/validators'
import CartItem from '#models/cart_item'

export class CustomerCartItemsService {
  async getCartItems(userId: string) {
    logger.info('Getting items from cart for user %s', userId)

    const cartItems = await CartItem.query().where('user_id', userId)
    logger.info('successfully retrieved %d items for %s', cartItems.length, userId)
    return cartItems
  }

  async addItem(userId: string, request: AddCartItemsRequest) {
    logger.info(
      'Adding item to cart for user %s, variationId: %d, quantity: %d',
      userId,
      request.variationId,
      request.quantity
    )

    const cartItem = await CartItem.create({
      userId,
      variationId: request.variationId,
      quantity: request.quantity,
      checked: true,
    })

    logger.info('successfully added item to cart for user %s, cartItemId: %d', userId, cartItem.id)
    return cartItem
  }

  async increment(userId: string, variationId: number) {
    logger.info('Incrementing quantity for user %s, variationId: %d', userId, variationId)

    const cartItem = await CartItem.query()
      .where('user_id', userId)
      .where('variation_id', variationId)
      .firstOrFail()

    cartItem.quantity += 1
    await cartItem.save()

    logger.info(
      'Successfully incremented quantity for user %s, variationId: %d, new quantity: %d',
      userId,
      variationId,
      cartItem.quantity
    )
  }

  async decrement(userId: string, variationId: number) {
    logger.info('Decrementing quantity for user %s, variationId: %d', userId, variationId)

    const cartItem = await CartItem.query()
      .where('user_id', userId)
      .where('variation_id', variationId)
      .firstOrFail()

    if (cartItem.quantity > 1) {
      cartItem.quantity -= 1
      await cartItem.save()

      logger.info(
        'Successfully decremented quantity for user %s, variationId: %d, new quantity: %d',
        userId,
        variationId,
        cartItem.quantity
      )
    } else {
      await cartItem.delete()
      logger.info(
        'Quantity reached zero, removed cart item for user %s, variationId: %d',
        userId,
        variationId
      )
    }
  }

  async checkItem(userId: string, variationId: number) {
    logger.info('Toggling check status for user %s, variationId: %d', userId, variationId)

    const cartItem = await CartItem.query()
      .where('user_id', userId)
      .where('variation_id', variationId)
      .firstOrFail()

    cartItem.checked = !cartItem.checked
    await cartItem.save()
    logger.info(`successfully updated cart Item check to ${cartItem.checked}`)
    return cartItem.checked
  }

  async removeItem(userId: string, variationId: number) {
    logger.info('removing item for user %s, variationId: %d', userId, variationId)

    await CartItem.query().where('user_id', userId).where('variation_id', variationId).delete()

    logger.info('item %d removed from user %s cart', userId, variationId)
  }
}
