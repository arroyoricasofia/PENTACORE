import logger from '@adonisjs/core/services/logger'
import { type AddCartItemsRequest } from '@pentacore/validators'
import CartItem from '#models/cart_item'
import Variation from '#models/variation'
import db from '@adonisjs/lucid/services/db'
import { CustomerProductDiscountStatus } from '@pentacore/models'

export class CustomerCartItemsService {
  async getCartItems(userId: string) {
    logger.info('Getting items from cart for user %s', userId)

    const cartItems = await CartItem.query()
      .where('user_id', userId)
      .preload('variation', (variationQuery) => {
        variationQuery.preload('product', (productQuery) => {
          productQuery.preload('thumbnail')
          productQuery.preload('category')
        })
        variationQuery.preload('image')
        variationQuery.preload('attributeValues', (avQuery) => {
          avQuery.preload('attribute')
        })
        variationQuery.preload('customerProductDiscounts', (cdq) => {
          cdq
            .where('user_id', userId)
            .whereIn('status', [
              CustomerProductDiscountStatus.APPROVED,
              CustomerProductDiscountStatus.PENDING_ADJUSTMENT,
            ])
        })
        variationQuery.preload('stocks', (stocksQuery) => {
          stocksQuery.preload('warehouse', (wq) => {
            wq.select('id', 'name', 'is_default', 'address_id')
            wq.preload('address', (aq) =>
              aq.select(
                'id',
                'address_line',
                'city_municipality',
                'province',
                'barangay',
                'postal_code'
              )
            )
          })
        })
        variationQuery.preload('prices', (pq) => {
          pq.preload('warehouse', (wq) => {
            wq.select('id', 'name', 'is_default', 'address_id')
            wq.preload('address', (aq) =>
              aq.select(
                'id',
                'address_line',
                'city_municipality',
                'province',
                'barangay',
                'postal_code'
              )
            )
          })
        })
      })
    logger.info('Successfully retrieved %d items for %s', cartItems.length, userId)
    return cartItems
  }

  async addItem(userId: string, request: AddCartItemsRequest) {
    logger.info(
      'Adding item to cart for user %s, variationId: %d, quantity: %d',
      userId,
      request.variationId,
      request.quantity
    )

    const cartItem = await db.transaction(async (trx) => {
      // Fetch the product's increment to validate the requested quantity
      const variation = await Variation.query({ client: trx })
        .where('id', request.variationId)
        .preload('product')
        .firstOrFail()

      const productIncrement = variation.product?.increment ?? 1

      if (productIncrement > 1 && request.quantity % productIncrement !== 0) {
        throw Object.assign(
          new Error(
            `Quantity for "${variation.product?.name ?? 'this product'}" must be in multiples of ${productIncrement}. Received: ${request.quantity}.`
          ),
          { status: 422 }
        )
      }

      const existingCartItem = await CartItem.query({ client: trx })
        .where('user_id', userId)
        .where('variation_id', request.variationId)
        .forUpdate()
        .first()

      if (existingCartItem) {
        existingCartItem.useTransaction(trx)
        const newQuantity = existingCartItem.quantity + request.quantity
        if (productIncrement > 1 && newQuantity % productIncrement !== 0) {
          throw Object.assign(
            new Error(
              `Combined quantity (${newQuantity}) for "${variation.product?.name ?? 'this product'}" must be in multiples of ${productIncrement}.`
            ),
            { status: 422 }
          )
        }
        existingCartItem.quantity = newQuantity
        existingCartItem.checked = false
        await existingCartItem.save()

        logger.info(
          'Merged cart item for user %s, variationId: %d, new quantity: %d',
          userId,
          request.variationId,
          existingCartItem.quantity
        )

        return existingCartItem
      }

      const newCartItem = new CartItem()
      newCartItem.useTransaction(trx)
      newCartItem.userId = userId
      newCartItem.variationId = request.variationId
      newCartItem.quantity = request.quantity
      newCartItem.checked = false
      await newCartItem.save()
      return newCartItem
    })

    logger.info('Successfully saved cart item for user %s, cartItemId: %d', userId, cartItem.id)

    // Re-fetch with preloads so the frontend receives full variation/product data
    return
  }

  async increment(userId: string, cartItemId: number) {
    logger.info('Incrementing quantity for user %s, cartItemId: %d', userId, cartItemId)

    const cartItem = await db.transaction(async (trx) => {
      const targetCartItem = await CartItem.query({ client: trx })
        .where('user_id', userId)
        .where('id', cartItemId)
        .preload('variation', (q) => q.preload('product'))
        .forUpdate()
        .firstOrFail()

      const productIncrement = targetCartItem.variation?.product?.increment ?? 1

      targetCartItem.useTransaction(trx)
      targetCartItem.quantity += productIncrement
      await targetCartItem.save()
      return targetCartItem
    })

    logger.info(
      'Successfully incremented quantity for user %s, cartItemId: %d, new quantity: %d',
      userId,
      cartItemId,
      cartItem.quantity
    )
  }

  async decrement(userId: string, cartItemId: number) {
    logger.info('Decrementing quantity for user %s, cartItemId: %d', userId, cartItemId)

    await db.transaction(async (trx) => {
      const cartItem = await CartItem.query({ client: trx })
        .where('user_id', userId)
        .where('id', cartItemId)
        .preload('variation', (q) => q.preload('product'))
        .forUpdate()
        .firstOrFail()

      const productIncrement = cartItem.variation?.product?.increment ?? 1

      cartItem.useTransaction(trx)

      if (cartItem.quantity > productIncrement) {
        cartItem.quantity -= productIncrement
        await cartItem.save()

        logger.info(
          'Successfully decremented quantity for user %s, cartItemId: %d, new quantity: %d',
          userId,
          cartItemId,
          cartItem.quantity
        )
        return
      }

      await cartItem.delete()
      logger.info(
        'Quantity at minimum, removed cart item for user %s, cartItemId: %d',
        userId,
        cartItemId
      )
    })
  }

  async checkItem(userId: string, cartItemId: number) {
    logger.info('Toggling check status for user %s, cartItemId: %d', userId, cartItemId)

    const cartItem = await db.transaction(async (trx) => {
      const targetCartItem = await CartItem.query({ client: trx })
        .where('user_id', userId)
        .where('id', cartItemId)
        .forUpdate()
        .firstOrFail()

      targetCartItem.useTransaction(trx)
      targetCartItem.checked = !targetCartItem.checked
      await targetCartItem.save()
      return targetCartItem
    })

    logger.info(
      'Successfully updated cart item check to %s for cartItemId: %d',
      cartItem.checked,
      cartItemId
    )
    return cartItem.checked
  }

  async removeItem(userId: string, cartItemId: number) {
    logger.info('Removing cart item %d for user %s', cartItemId, userId)

    const cartItem = await CartItem.query()
      .where('id', cartItemId)
      .where('user_id', userId)
      .firstOrFail()

    await cartItem.delete()
    logger.info('Item %d removed from user %s cart', cartItemId, userId)
  }

  /**
   * Reduces or removes items from the cart based on ordered variations and quantities.
   * If ordered quantity is >= cart quantity, the item is removed.
   */
  async removeItemsByVariations(
    userId: string,
    items: { variationId: number; quantity: number }[],
    trx?: any
  ) {
    logger.info('Cleaning up cart for user %s based on %d ordered items', userId, items.length)

    for (const item of items) {
      const cartItem = await CartItem.query({ client: trx })
        .where('user_id', userId)
        .where('variation_id', item.variationId)
        .first()

      if (cartItem) {
        cartItem.useTransaction(trx)
        if (cartItem.quantity <= item.quantity) {
          logger.info(
            'Removing cart item for variation %d (ordered %d, had %d)',
            item.variationId,
            item.quantity,
            cartItem.quantity
          )
          await cartItem.delete()
        } else {
          logger.info(
            'Reducing cart item quantity for variation %d by %d (was %d)',
            item.variationId,
            item.quantity,
            cartItem.quantity
          )
          cartItem.quantity -= item.quantity
          await cartItem.save()
        }
      }
    }
  }

  /**
   * Restores items to the cart when an order is cancelled.
   */
  async restoreItemsByVariations(
    userId: string,
    items: { variationId: number; quantity: number }[],
    trx?: any
  ) {
    logger.info(
      'Restoring cart items for user %s based on %d cancelled items',
      userId,
      items.length
    )

    for (const item of items) {
      const existingCartItem = await CartItem.query({ client: trx })
        .where('user_id', userId)
        .where('variation_id', item.variationId)
        .forUpdate()
        .first()

      if (existingCartItem) {
        existingCartItem.useTransaction(trx)
        existingCartItem.quantity += item.quantity
        existingCartItem.checked = false // Optionally keep them checked? Unchecked is safer.
        await existingCartItem.save()
        logger.info(
          'Restored cart item quantity for variation %d by %d (new: %d)',
          item.variationId,
          item.quantity,
          existingCartItem.quantity
        )
      } else {
        const newCartItem = new CartItem()
        newCartItem.useTransaction(trx)
        newCartItem.userId = userId
        newCartItem.variationId = item.variationId
        newCartItem.quantity = item.quantity
        newCartItem.checked = false
        await newCartItem.save()
        logger.info(
          'Created new cart item for variation %d with quantity %d',
          item.variationId,
          item.quantity
        )
      }
    }
  }
}
