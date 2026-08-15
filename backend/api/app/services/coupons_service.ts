import type {
  CouponIndexRequest,
  CreateCouponRequest,
  GiveCouponRequest,
  PageRequest,
} from '@pentacore/validators'
import logger from '@adonisjs/core/services/logger'
import Coupon from '#models/coupon'
import CustomerCoupon from '#models/customer_coupon'
import User from '#models/user'
import db from '@adonisjs/lucid/services/db'
import { CouponType } from '@pentacore/models'
import { DateTime } from 'luxon'
import AuditService from '#services/audit_service'
import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'

@inject()
export class CouponsService {
  constructor(protected audit: AuditService) {}
  async getCoupons(request: CouponIndexRequest) {
    logger.info('fetching coupons', { request })

    const query = Coupon.query()
      .preload('percentageCoupon')
      .preload('valueCoupon')
      .preload('products')
      .preload('categories')
      .orderBy('createdAt', 'desc')

    if (request.query) {
      const q = `%${request.query.trim()}%`
      query.where((subQuery) => {
        subQuery.whereILike('code', q).orWhereILike('name', q)
      })
    }

    if (request.type) {
      query.where('coupon_type', request.type)
    }

    if (request.status) {
      const statuses = Array.isArray(request.status) ? request.status : [request.status]
      if (statuses.length > 0) {
        query.whereIn('status', statuses)
      }
    }

    if (request.isPrivate !== undefined) {
      query.where('is_private', request.isPrivate)
    }

    const coupons = await query.paginate(request.page, request.pageSize)

    const couponModels = coupons.all()
    const couponIds = couponModels.map((c: Coupon) => c.id)
    const activeCounts =
      couponIds.length > 0
        ? await db
            .from('customer_coupons')
            .whereIn('coupon_id', couponIds)
            .where('is_active', true)
            .groupBy('coupon_id')
            .select('coupon_id')
            .count('* as count')
        : []

    const countMap = new Map<string, number>()
    for (const row of activeCounts) {
      countMap.set(row.coupon_id, Number(row.count || 0))
    }

    const serializedRows = couponModels.map((c: Coupon) => {
      const json = c.toJSON() as Record<string, any>
      json['activeUsers'] = countMap.get(c.id) || 0
      return json
    })

    logger.info('Coupons fetched successfully', { count: coupons.total })
    return {
      meta: coupons.getMeta(),
      data: serializedRows,
    }
  }

  async createCoupon(request: CreateCouponRequest, actor?: User, ctx?: HttpContext) {
    logger.info('Creating coupon', { couponType: request.couponType, code: request.code })

    if (
      request.couponType === CouponType.VALUE &&
      (request.incrementRequired === null) !== (request.incrementValue === null)
    ) {
      throw new Error('incrementRequired and incrementValue must both be provided or both be null')
    }

    const existingCoupon = await Coupon.query().where('code', request.code).first()
    if (existingCoupon) {
      throw new Error('Coupon code already exists')
    }

    const trx = await db.transaction()

    try {
      const coupon = await Coupon.create(
        {
          couponType: request.couponType,
          code: request.code,
          name: request.name,
          validityStart: request.validityStart ? DateTime.fromJSDate(request.validityStart) : null,
          validityEnd: request.validityEnd ? DateTime.fromJSDate(request.validityEnd) : null,
          minimumPurchaseAmount: request.minimumPurchaseAmount.toString(),
          maximumDiscount:
            request.maximumDiscount === null || request.maximumDiscount === undefined
              ? null
              : request.maximumDiscount.toString(),
          status: request.status,
          redemptionPerUser: request.redemptionPerUser,
          totalRedemptionsAllowed: request.totalRedemptionsAllowed,
          totalRedemptionsLimit: request.totalRedemptionsAllowed
            ? (request.totalRedemptionsLimit ?? null)
            : null,
          isPrivate: request.isPrivate,
        },
        { client: trx }
      )

      if (request.productIds && request.productIds.length > 0) {
        await coupon.related('products').attach(request.productIds, trx)
      }

      if (request.categoryIds && request.categoryIds.length > 0) {
        await coupon.related('categories').attach(request.categoryIds, trx)
      }

      if (request.couponType === CouponType.VALUE) {
        await coupon.related('valueCoupon').create(
          {
            value: request.value.toString(),
            incrementRequired:
              request.incrementRequired === null || request.incrementRequired === undefined
                ? null
                : request.incrementRequired.toString(),
            incrementValue:
              request.incrementValue === null || request.incrementValue === undefined
                ? null
                : request.incrementValue.toString(),
          },
          { client: trx }
        )
      } else {
        await coupon.related('percentageCoupon').create(
          {
            percentage: request.percentage.toString(),
          },
          { client: trx }
        )
      }

      await coupon.load('valueCoupon')
      await coupon.load('percentageCoupon')

      await trx.commit()
      logger.info('Coupon created successfully', { couponId: coupon.id })

      if (actor) {
        await this.audit.log(actor, {
          event: 'marketing.coupon_created',
          auditableType: 'Coupon',
          auditableId: coupon.id,
          newValues: coupon.toJSON(),
          ctx,
        })
      }

      return coupon
    } catch (error) {
      await trx.rollback()
      logger.error('Failed to create coupon', { error })
      throw error
    }
  }

  async deleteCoupon(id: string, actor?: User, ctx?: HttpContext) {
    logger.info('Deleting coupon', { id })
    const coupon = await Coupon.findOrFail(id)
    const oldValues = coupon.toJSON()

    const trx = await db.transaction()

    try {
      // Delete from related tables that don't have CASCADE
      await trx.from('customer_coupons').where('coupon_id', id).delete()
      await trx.from('product_coupons').where('coupon_id', id).delete()
      await trx.from('category_coupons').where('coupon_id', id).delete()
      await trx.from('value_coupons').where('coupon_id', id).delete()
      await trx.from('percentage_coupons').where('coupon_id', id).delete()

      // event_coupons usually has CASCADE but we can be explicit if needed
      // based on the migration check earlier, it has CASCADE

      await coupon.useTransaction(trx).delete()

      await trx.commit()
      logger.info('Coupon and related records deleted successfully', { id })

      if (actor) {
        await this.audit.log(actor, {
          event: 'marketing.coupon_deleted',
          auditableType: 'Coupon',
          auditableId: coupon.id,
          oldValues,
          ctx,
        })
      }
    } catch (error: unknown) {
      await trx.rollback()
      logger.error('Failed to delete coupon', { id, error })
      const message = error instanceof Error ? error.message : 'Unknown error'
      throw new Error(`Failed to delete coupon: ${message}`)
    }
  }

  async getCoupon(id: string) {
    logger.info('Retrieving coupon', { id })
    const coupon = await Coupon.query()
      .where('id', id)
      .preload('percentageCoupon')
      .preload('valueCoupon')
      .preload('products')
      .preload('categories')
      .firstOrFail()

    const result = coupon.toJSON()
    result.totalRedemptions = Number(coupon.totalRedemptions || 0)
    result.totalSavings = Number(coupon.totalSavings || 0)

    return result
  }

  async getCouponActiveUsers(id: string, request: PageRequest) {
    const page = request.page || 1
    const pageSize = request.pageSize || 5

    const activeUsersQuery = db
      .from('customer_coupons')
      .join('users', 'customer_coupons.customer_id', '=', 'users.id')
      .where('customer_coupons.coupon_id', id)
      .where('customer_coupons.is_active', true)
      .select(
        'users.id',
        'users.first_name as firstName',
        'users.last_name as lastName',
        'users.email',
        'customer_coupons.created_at as dateRedeemed',
        'customer_coupons.expires_at as expiryDate'
      )
      .orderBy('customer_coupons.created_at', 'desc')

    const paginated = await activeUsersQuery.paginate(page, pageSize)
    const rows = paginated.all().map((u: any) => ({
      id: u.id,
      name: `${u.firstName || ''} ${u.lastName || ''}`.trim() || u.email,
      email: u.email,
      dateRedeemed: u.dateRedeemed,
      expiryDate: u.expiryDate || 'No expiry',
    }))

    return {
      meta: paginated.getMeta(),
      data: rows,
    }
  }

  async getCouponUsageHistory(id: string, request: PageRequest) {
    const page = request.page || 1
    const pageSize = request.pageSize || 5

    const usageHistoryQuery = db
      .from('customer_orders')
      .join('customer_coupons', 'customer_orders.customer_coupon_id', '=', 'customer_coupons.id')
      .join('users', 'customer_orders.user_id', '=', 'users.id')
      .where('customer_coupons.coupon_id', id)
      .where('customer_orders.is_payment_approved', true)
      .select(
        'customer_orders.id as orderId',
        'users.first_name as firstName',
        'users.last_name as lastName',
        'users.email',
        'customer_orders.total_amount as orderTotal',
        'customer_orders.discount_total as discountGiven',
        'customer_orders.created_at as dateUsed'
      )
      .orderBy('customer_orders.created_at', 'desc')

    const paginated = await usageHistoryQuery.paginate(page, pageSize)
    const rows = paginated.all().map((h: any) => ({
      id: h.orderId,
      orderId: h.orderId,
      customerName: `${h.firstName || ''} ${h.lastName || ''}`.trim() || h.email,
      orderTotal: Number(h.orderTotal || 0),
      discountGiven: Number(h.discountGiven || 0),
      dateUsed: h.dateUsed,
    }))

    return {
      meta: paginated.getMeta(),
      data: rows,
    }
  }

  async giveCoupon(couponId: string, request: GiveCouponRequest, actor?: User, ctx?: HttpContext) {
    logger.info({ couponId, ...request }, 'Admin giving coupon directly to user')

    const coupon = await Coupon.query().where('id', couponId).firstOrFail()
    const user = await User.query().where('id', request.userId).firstOrFail()

    const records = await db.transaction(async (trx) => {
      const created: CustomerCoupon[] = []
      for (let i = 0; i < request.quantity; i++) {
        const cc = await CustomerCoupon.create(
          {
            customerId: user.id,
            couponId: coupon.id,
            isActive: true,
            // If no deadline, expiresAt remains null
            expiresAt: coupon.validityEnd ?? null,
          },
          { client: trx }
        )
        created.push(cc)
      }
      return created
    })

    logger.info(
      { couponId, userId: request.userId, quantity: request.quantity },
      'Coupon(s) successfully given to user'
    )

    if (actor) {
      await this.audit.log(actor, {
        event: 'marketing.coupon_given',
        auditableType: 'Coupon',
        auditableId: coupon.id,
        newValues: { userId: request.userId, quantity: request.quantity, couponCode: coupon.code },
        ctx,
      })
    }

    return { given: records.length, couponCode: coupon.code, userId: user.id }
  }
}
