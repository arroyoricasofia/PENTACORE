import { inject } from '@adonisjs/core'
import CustomerProductDiscount from '#models/customer_product_discount'
import Variation from '#models/variation'
import User from '#models/user'
import logger from '@adonisjs/core/services/logger'
import AuditService from '#services/audit_service'
import type { HttpContext } from '@adonisjs/core/http'
import { CustomerProductDiscountStatus } from '@pentacore/models'
import type {
  CustomerProductDiscountCreateRequest,
  CustomerProductDiscountIndexRequest,
} from '@pentacore/validators'

@inject()
export default class CustomerProductDiscountsService {
  constructor(protected audit: AuditService) {}

  async indexDiscounts(customerId: string, request: CustomerProductDiscountIndexRequest) {
    logger.info('Indexing customer product discounts (variation-first)', {
      customerId,
      ...request,
    })

    await User.findOrFail(customerId)

    const query = Variation.query()
      .withScopes((s) => s.ignoreDeleted())
      .preload('product', (pq) => pq.select('id', 'name'))
      .preload('customerProductDiscounts', (cdq) => {
        cdq.where('user_id', customerId)
      })
      .preload('prices', (pq) => {
        pq.preload('warehouse')
      })
      .select('variations.*')

    // Search query filter (variation name, SKU, or product name)
    if (request.query) {
      const q = `%${request.query.trim()}%`
      query.where((wq) => {
        wq.whereILike('variations.name', q)
          .orWhereILike('variations.sku', q)
          .orWhereHas('product', (pq) => pq.whereILike('products.name', q))
      })
    }

    // Category / SubCategory filter
    const subCategoryId = request.subCategory
    const categoryId = request.category
    if (subCategoryId) {
      query.whereHas('product', (pq) => {
        pq.where('sub_category_id', subCategoryId)
      })
    } else if (categoryId) {
      query.whereHas('product', (pq) => {
        pq.where('category_id', categoryId)
      })
    }

    // Left join with customer_product_discounts to order and filter by status
    query.joinRaw(
      'LEFT JOIN customer_product_discounts as cpd ON cpd.variation_id = variations.id AND cpd.user_id = ?',
      [customerId]
    )

    // Status filter
    if (request.status === 'APPROVED') {
      query.where('cpd.status', CustomerProductDiscountStatus.APPROVED)
    } else if (request.status === 'PENDING') {
      query.where('cpd.status', CustomerProductDiscountStatus.PENDING)
    } else if (request.status === 'PENDING_ADJUSTMENT') {
      query.where('cpd.status', CustomerProductDiscountStatus.PENDING_ADJUSTMENT)
    } else if (request.status === 'REJECTED') {
      query.where('cpd.status', CustomerProductDiscountStatus.REJECTED)
    } else if (request.status === 'NO_RECORD') {
      query.whereNull('cpd.user_id')
    } else {
      // Default ALL: bring discounted / pending variations to the top
      query.orderByRaw('CASE WHEN cpd.user_id IS NOT NULL THEN 0 ELSE 1 END')
    }

    query.orderBy('variations.name', 'asc')

    const paginated = await query.paginate(request.page, request.pageSize)

    const data = paginated.all().map((variation) => {
      const discount = variation.customerProductDiscounts?.[0] ?? null
      const defaultWhPrice =
        variation.prices?.find((p) => p.warehouse?.isDefault) ?? variation.prices?.[0]
      const defaultPrice =
        defaultWhPrice && defaultWhPrice.price !== null && defaultWhPrice.price !== undefined
          ? Number(defaultWhPrice.price)
          : Number(variation.price) || Number(variation.srp) || 0

      return {
        id: variation.id,
        name: variation.name,
        sku: variation.sku,
        defaultPrice,
        productId: variation.productId,
        product: variation.product
          ? { id: variation.product.id, name: variation.product.name }
          : null,
        customerProductDiscount: discount
          ? {
              userId: discount.userId,
              variationId: discount.variationId,
              price: discount.price,
              adjustedPrice: discount.adjustedPrice ?? null,
              status: discount.status,
              createdAt: discount.createdAt ? discount.createdAt.toISO() : null,
              updatedAt: discount.updatedAt ? discount.updatedAt.toISO() : null,
            }
          : null,
      }
    })

    logger.info(
      'Retrieved %d variations for customer %s product discounts (page %d)',
      data.length,
      customerId,
      request.page
    )

    return {
      data,
      meta: paginated.getMeta(),
    }
  }

  async getDiscounts(userId: string) {
    logger.info('Fetching customer product discounts for user %s', userId)

    await User.findOrFail(userId)

    const discounts = await CustomerProductDiscount.query()
      .where('userId', userId)
      .preload('variation', (vq) => {
        vq.preload('product')
      })
      .orderBy('createdAt', 'desc')

    logger.info('Retrieved %d product discounts for user %s', discounts.length, userId)
    return discounts
  }

  async createDiscount(
    userId: string,
    data: CustomerProductDiscountCreateRequest,
    actor?: User,
    ctx?: HttpContext
  ) {
    logger.info(
      'Setting product discount for user %s, variation %d to price %d',
      userId,
      data.variationId,
      data.price
    )

    const user = await User.findOrFail(userId)
    const variation = await Variation.findOrFail(data.variationId)

    const existing = await CustomerProductDiscount.query()
      .where('userId', user.id)
      .where('variationId', variation.id)
      .first()

    let discount: CustomerProductDiscount

    if (
      existing &&
      (existing.status === CustomerProductDiscountStatus.APPROVED ||
        existing.status === CustomerProductDiscountStatus.PENDING_ADJUSTMENT)
    ) {
      // Keep active price intact, set adjustedPrice and PENDING_ADJUSTMENT
      existing.adjustedPrice = data.price
      existing.status = CustomerProductDiscountStatus.PENDING_ADJUSTMENT
      await existing.save()
      discount = existing
    } else if (existing) {
      existing.price = data.price
      existing.adjustedPrice = null
      existing.status = CustomerProductDiscountStatus.PENDING
      await existing.save()
      discount = existing
    } else {
      discount = await CustomerProductDiscount.create({
        userId: user.id,
        variationId: variation.id,
        price: data.price,
        adjustedPrice: null,
        status: CustomerProductDiscountStatus.PENDING,
      })
    }

    await discount.load('variation', (vq) => {
      vq.preload('product')
    })

    if (actor) {
      await this.audit.log(actor, {
        event: 'customer.product_discount_created',
        auditableType: 'CustomerProductDiscount',
        auditableId: `${user.id}:${variation.id}`,
        newValues: discount.toJSON(),
        ctx,
      })
    }

    return discount
  }

  async updateDiscount(
    userId: string,
    variationId: number,
    price: number,
    actor?: User,
    ctx?: HttpContext
  ) {
    logger.info(
      'Updating product discount for user %s, variation %d to price %d',
      userId,
      variationId,
      price
    )

    const discount = await CustomerProductDiscount.query()
      .where('userId', userId)
      .where('variationId', variationId)
      .preload('variation', (vq) => {
        vq.preload('product')
      })
      .firstOrFail()

    const oldValues = discount.toJSON()

    if (
      discount.status === CustomerProductDiscountStatus.APPROVED ||
      discount.status === CustomerProductDiscountStatus.PENDING_ADJUSTMENT
    ) {
      discount.adjustedPrice = price
      discount.status = CustomerProductDiscountStatus.PENDING_ADJUSTMENT
    } else {
      discount.price = price
      discount.adjustedPrice = null
      discount.status = CustomerProductDiscountStatus.PENDING
    }

    await discount.save()

    if (actor) {
      await this.audit.log(actor, {
        event: 'customer.product_discount_updated',
        auditableType: 'CustomerProductDiscount',
        auditableId: `${userId}:${variationId}`,
        oldValues,
        newValues: discount.toJSON(),
        ctx,
      })
    }

    return discount
  }

  async approveDiscount(userId: string, variationId: number, actor?: User, ctx?: HttpContext) {
    logger.info('Approving product discount for user %s, variation %d', userId, variationId)

    const discount = await CustomerProductDiscount.query()
      .where('userId', userId)
      .where('variationId', variationId)
      .preload('variation', (vq) => {
        vq.preload('product')
      })
      .firstOrFail()

    const oldValues = discount.toJSON()

    if (
      discount.status === CustomerProductDiscountStatus.PENDING_ADJUSTMENT &&
      discount.adjustedPrice !== null
    ) {
      discount.price = discount.adjustedPrice
      discount.adjustedPrice = null
      discount.status = CustomerProductDiscountStatus.APPROVED
    } else {
      discount.status = CustomerProductDiscountStatus.APPROVED
    }

    await discount.save()

    if (actor) {
      await this.audit.log(actor, {
        event: 'customer.product_discount_approved',
        auditableType: 'CustomerProductDiscount',
        auditableId: `${userId}:${variationId}`,
        oldValues,
        newValues: discount.toJSON(),
        ctx,
      })
    }

    return discount
  }

  async rejectDiscount(userId: string, variationId: number, actor?: User, ctx?: HttpContext) {
    logger.info('Rejecting product discount for user %s, variation %d', userId, variationId)

    const discount = await CustomerProductDiscount.query()
      .where('userId', userId)
      .where('variationId', variationId)
      .preload('variation', (vq) => {
        vq.preload('product')
      })
      .firstOrFail()

    const oldValues = discount.toJSON()

    if (discount.status === CustomerProductDiscountStatus.PENDING_ADJUSTMENT) {
      // Revert proposed adjustment to maintain active approved discount
      discount.adjustedPrice = null
      discount.status = CustomerProductDiscountStatus.APPROVED
      await discount.save()

      if (actor) {
        await this.audit.log(actor, {
          event: 'customer.product_discount_rejected',
          auditableType: 'CustomerProductDiscount',
          auditableId: `${userId}:${variationId}`,
          oldValues,
          newValues: discount.toJSON(),
          ctx,
        })
      }

      return discount
    } else {
      // When a pending new discount is rejected, completely delete the record
      await discount.delete()

      if (actor) {
        await this.audit.log(actor, {
          event: 'customer.product_discount_rejected',
          auditableType: 'CustomerProductDiscount',
          auditableId: `${userId}:${variationId}`,
          oldValues,
          ctx,
        })
      }

      return null
    }
  }

  async deleteDiscount(userId: string, variationId: number, actor?: User, ctx?: HttpContext) {
    logger.info('Deleting product discount for user %s, variation %d', userId, variationId)

    const discount = await CustomerProductDiscount.query()
      .where('userId', userId)
      .where('variationId', variationId)
      .firstOrFail()

    const oldValues = discount.toJSON()
    await discount.delete()

    if (actor) {
      await this.audit.log(actor, {
        event: 'customer.product_discount_deleted',
        auditableType: 'CustomerProductDiscount',
        auditableId: `${userId}:${variationId}`,
        oldValues,
        ctx,
      })
    }

    return true
  }
}
