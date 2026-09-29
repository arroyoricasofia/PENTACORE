import { inject } from '@adonisjs/core'
import { DateTime } from 'luxon'
import db from '@adonisjs/lucid/services/db'
import CustomerOrder from '#models/customer_order'
import PaymentApproval from '#models/payment_approval'
import PaymentApprovalHistory from '#models/payment_approval_history'
import OrderStatusHistory from '#models/order_status_history'
import CustomerCoupon from '#models/customer_coupon'
import Coupon from '#models/coupon'
import Variation from '#models/variation'
import StocksService from '#services/stocks_service'
import FulfillmentService from '#services/fulfillment_service'
import PaymentApprovalsService from '#services/payment_approvals_service'
import { PaymentsService } from '#services/payments_service'
import { CustomerCartItemsService } from '#services/customer_cart_items_service'
import { FilesService } from '#services/files_service'
import { NotificationsService } from '#services/notifications_service'
import CustomerProfile from '#models/customer_profile'
import CustomerProductDiscount from '#models/customer_product_discount'
import WalletTransaction from '#models/wallet_transaction'
import Address from '#models/address'
import PsgcCityMunicipality from '#models/psgc_city_municipality'

import Delivery from '#models/delivery'

import {
  CustomerOrderStatus,
  CustomerProductDiscountStatus,
  CouponType,
  PaymentApprovalStatus,
  PaymentApprovalType,
  SupplyType,
  WarehouseScope,
  FileResourceType,
  FileType,
  WalletTransactionType,
  PaymentChannel,
  PaymentDestination,
  DeliveryMethod,
  UserType,
  DeliveryStatus,
} from '@pentacore/models'
import {
  CustomerOrderIndexRequest,
  CustomerOrderCreateRequest,
  CustomerOrderUpdateRequest,
  SubmitPaymentProofRequest,
} from '@pentacore/validators'
import logger from '@adonisjs/core/services/logger'
const paymentLogger = logger.use('payments')
import User from '#models/user'
import AuditService from '#services/audit_service'
import type { HttpContext } from '@adonisjs/core/http'
import { toError } from '#helpers/to_error'
import { resolvePaymentMethodFromChannel } from '#helpers/resolve_payment_method'
import ShippingZonesService from '#services/shipping_zones_service'

@inject()
export class CustomerOrdersService {
  constructor(
    protected stocks: StocksService,
    protected fulfillment: FulfillmentService,
    protected payments: PaymentsService,
    protected cartItems: CustomerCartItemsService,
    protected audit: AuditService,
    protected paymentApprovals: PaymentApprovalsService,
    protected filesService: FilesService,
    protected notifications: NotificationsService,
    protected shippingZones: ShippingZonesService
  ) {}

  private readonly paymentApprovalRequiredStatuses: ReadonlySet<CustomerOrderStatus> = new Set([
    CustomerOrderStatus.AWAITING_STOCK,
    CustomerOrderStatus.PARTIALLY_READY_FOR_PICKUP,
    CustomerOrderStatus.PARTIALLY_READY_FOR_DELIVERY,
    CustomerOrderStatus.FOR_PICKUP,
    CustomerOrderStatus.FOR_DELIVERY,
    CustomerOrderStatus.IN_TRANSIT,
    CustomerOrderStatus.DELIVERED,
    CustomerOrderStatus.PARTIALLY_COMPLETED,
    CustomerOrderStatus.COMPLETED,
    CustomerOrderStatus.FOR_RETURN,
    CustomerOrderStatus.RETURNED,
    CustomerOrderStatus.FAILED_TRANSIT,
  ])

  async index(request: CustomerOrderIndexRequest, user: User) {
    logger.info({ request, userId: user.id }, 'Fetching customer orders with filters')
    const query = CustomerOrder.query()
    const pageSize = 20

    const isRestricted = user.warehouseScope === WarehouseScope.SPECIFIC
    const allowedIds = user.warehouseAccess

    if (isRestricted) {
      if (request.warehouseId) {
        if (!allowedIds.includes(request.warehouseId)) {
          throw new Error('Access denied to requested warehouse')
        }
        query.where('warehouse_id', request.warehouseId)
      } else {
        query.whereIn('warehouse_id', allowedIds)
      }
    } else if (request.warehouseId) {
      query.where('warehouse_id', request.warehouseId)
    }

    query
      .preload('statusHistory', (q) => q.orderBy('created_at', 'desc'))
      .preload('warehouse')
      .preload('customerCoupon')
      .preload('agent')
      .preload('items', (q) => {
        q.preload('variation', (vq) => {
          vq.preload('image', (iq) => iq.select('id', 'url'))
          vq.preload('attributeValues', (avq) => {
            avq.preload('attribute')
          })
          vq.preload('product', (pq) => {
            pq.preload('thumbnail', (tq) => tq.select('id', 'url'))
            pq.preload('category')
          })
        })
      })
      .preload('paymentApprovals', (q) => q.orderBy('created_at', 'desc').limit(1))
      .preload('customer', (q) => q.preload('customerProfile'))

    const isCustomer =
      user.userType === UserType.CUSTOMER ||
      user.userType === UserType.GUEST_CUSTOMER ||
      Boolean(request.userId)

    if (isCustomer) {
      query.orderBy('customer_orders.created_at', 'desc')
    } else {
      query
        .orderByRaw(
          `
          CASE
            -- Tier 1: Payment Under Review & Payment Resubmission
            WHEN (
              SELECT LOWER(pa.status)
              FROM payment_approvals pa
              WHERE pa.target_id = customer_orders.id::text
                AND pa.target_type IN ('${PaymentApprovalType.CUSTOMER_ORDER_PAYMENT}', '${PaymentApprovalType.QUOTATION_PAYMENT}')
              ORDER BY pa.created_at DESC, pa.id DESC
              LIMIT 1
            ) IN ('pending', 'for_resubmission')
            OR COALESCE(customer_orders.latest_status, '') = '${CustomerOrderStatus.PAYMENT_RESUBMISSION}'
            THEN 1

            -- Tier 2: Pending Payment
            WHEN COALESCE(customer_orders.latest_status, '') IN (
              '${CustomerOrderStatus.PENDING_PAYMENT}',
              '${CustomerOrderStatus.PENDING}'
            ) THEN 2

            -- Tier 3: Ready for Fulfillment
            WHEN COALESCE(customer_orders.latest_status, '') IN (
              '${CustomerOrderStatus.AWAITING_STOCK}',
              '${CustomerOrderStatus.FOR_PICKUP}',
              '${CustomerOrderStatus.PARTIALLY_READY_FOR_PICKUP}',
              '${CustomerOrderStatus.FOR_DELIVERY}',
              '${CustomerOrderStatus.PARTIALLY_READY_FOR_DELIVERY}'
            ) THEN 3

            -- Tier 4: In Transit & Requests
            WHEN COALESCE(customer_orders.latest_status, '') IN (
              '${CustomerOrderStatus.IN_TRANSIT}',
              '${CustomerOrderStatus.CANCEL_REQUESTED}',
              '${CustomerOrderStatus.FOR_RETURN}'
            ) THEN 4

            -- Tier 5: Delivered & Completed
            WHEN COALESCE(customer_orders.latest_status, '') IN (
              '${CustomerOrderStatus.DELIVERED}',
              '${CustomerOrderStatus.PARTIALLY_COMPLETED}',
              '${CustomerOrderStatus.COMPLETED}'
            ) THEN 5

            -- Tier 6: Closed / Inactive
            WHEN COALESCE(customer_orders.latest_status, '') IN (
              '${CustomerOrderStatus.CANCELLED}',
              '${CustomerOrderStatus.RETURNED}',
              '${CustomerOrderStatus.PARTIALLY_RETURNED}',
              '${CustomerOrderStatus.FAILED_TRANSIT}'
            ) THEN 6

            ELSE 7
          END ASC
        `
        )
        .orderBy('customer_orders.created_at', 'desc')
    }

    if (request.userId) {
      query.where('user_id', request.userId)
    } else {
      // Employee query — hide PENDING_PAYMENT e-commerce customer orders (isDirectCheckout = true) that have no PaymentApproval record yet.
      // Quotations (isDirectCheckout = false / null) in PENDING_PAYMENT remain visible to employees.
      query.whereNot((subQ) => {
        subQ
          .where('is_direct_checkout', true)
          .whereIn('id', (osh) => {
            osh
              .select('order_id')
              .from('order_status_histories as osh1')
              .where('osh1.status', CustomerOrderStatus.PENDING_PAYMENT)
              .whereRaw(
                'osh1.created_at = (SELECT MAX(created_at) FROM order_status_histories as osh2 WHERE osh2.order_id = osh1.order_id)'
              )
          })
          .whereRaw(
            `"customer_orders"."id"::text NOT IN (
              SELECT "target_id" FROM "payment_approvals"
              WHERE "target_type" IN (?, ?) AND "target_id" IS NOT NULL
            )`,
            [PaymentApprovalType.CUSTOMER_ORDER_PAYMENT, PaymentApprovalType.QUOTATION_PAYMENT]
          )
      })
    }

    if (request.agentId) {
      if (request.agentId === 'office') {
        query.whereNull('agent_id')
      } else {
        query.where('agent_id', request.agentId)
      }

      if (request.getItems && !request.from && !request.to) {
        const startOfMonth = DateTime.now().startOf('month').toJSDate()
        const endOfMonth = DateTime.now().endOf('month').toJSDate()
        query.where('created_at', '>=', startOfMonth)
        query.where('created_at', '<=', endOfMonth)
      }
    }

    if (request.from) {
      query.where('created_at', '>=', request.from)
    }

    if (request.to) {
      query.where('created_at', '<=', request.to)
    }

    if (request.status && request.status.length > 0) {
      query.whereIn('id', (subquery) => {
        subquery
          .select('order_id')
          .from('order_status_histories as osh1')
          .whereIn('osh1.status', request.status!)
          .whereRaw(
            'osh1.created_at = (SELECT MAX(created_at) FROM order_status_histories as osh2 WHERE osh2.order_id = osh1.order_id)'
          )
      })
    }

    if (request.search) {
      const rawSearch = request.search.trim()
      const search = `%${rawSearch.toLowerCase()}%`
      const numericSearch = rawSearch.replace(/[^0-9]/g, '')

      query.where((q) => {
        // 1. Search through Customer Names, Email, and Company Name
        q.whereIn('user_id', (subQuery) => {
          subQuery
            .select('id')
            .from('users')
            .whereILike('users.first_name', search)
            .orWhereILike('users.last_name', search)
            .orWhereRaw("LOWER(users.first_name || ' ' || users.last_name) ILIKE ?", [search])
        })

        q.orWhereRaw('id::text ILIKE ?', [search])
          .orWhereRaw("('ORD-' || LPAD(tracking_id_number::text, 6, '0')) ILIKE ?", [search])
          .orWhereRaw('tracking_id_number::text ILIKE ?', [search])

        if (numericSearch.length > 0) {
          const num = Number.parseInt(numericSearch, 10)
          if (!Number.isNaN(num)) {
            q.orWhere('tracking_id_number', num)
          }
        }
      })
    }

    logger.info({ request }, 'Fetching customer orders with filters')

    try {
      const orders = await query.paginate(request.page, pageSize)
      logger.info(
        { count: orders.length, meta: orders.getMeta() },
        'Customer orders fetched successfully'
      )

      const staleOrders = orders
        .all()
        .filter(
          (o) =>
            o.status === CustomerOrderStatus.PENDING_PAYMENT &&
            o.xenditId &&
            (!o.paymentApprovals || o.paymentApprovals.length === 0)
        )

      if (staleOrders.length > 0) {
        paymentLogger.info(
          { count: staleOrders.length },
          'Syncing stale PENDING_PAYMENT orders with Xendit during index'
        )
        await Promise.allSettled(staleOrders.map((o) => this.syncWithXendit(o)))

        // Reload paymentApprovals for only the orders that were synced
        await Promise.allSettled(
          staleOrders.map((o) =>
            o.load('paymentApprovals', (q) => q.orderBy('created_at', 'desc').limit(1))
          )
        )
      }

      let itemSummary: any = null
      if (request.getItems) {
        const completedOrderIdsQuery = db
          .from('customer_orders as co')
          .select('co.id')
          .whereIn('co.id', (sub) => {
            sub
              .select('osh1.order_id')
              .from('order_status_histories as osh1')
              .where('osh1.status', CustomerOrderStatus.COMPLETED)
              .whereRaw(
                'osh1.created_at = (SELECT MAX(created_at) FROM order_status_histories as osh2 WHERE osh2.order_id = osh1.order_id)'
              )
          })

        if (isRestricted) {
          if (request.warehouseId && allowedIds.includes(request.warehouseId)) {
            completedOrderIdsQuery.where('co.warehouse_id', request.warehouseId)
          } else {
            completedOrderIdsQuery.whereIn('co.warehouse_id', allowedIds)
          }
        } else if (request.warehouseId) {
          completedOrderIdsQuery.where('co.warehouse_id', request.warehouseId)
        }

        if (request.userId) {
          completedOrderIdsQuery.where('co.user_id', request.userId)
        }

        if (request.agentId) {
          if (request.agentId === 'office') {
            completedOrderIdsQuery.whereNull('co.agent_id')
          } else {
            completedOrderIdsQuery.where('co.agent_id', request.agentId)
          }

          if (request.getItems && !request.from && !request.to) {
            const startOfMonth = DateTime.now().startOf('month').toJSDate()
            const endOfMonth = DateTime.now().endOf('month').toJSDate()
            completedOrderIdsQuery.where('co.created_at', '>=', startOfMonth)
            completedOrderIdsQuery.where('co.created_at', '<=', endOfMonth)
          }
        }

        if (request.from) {
          completedOrderIdsQuery.where('co.created_at', '>=', request.from)
        }
        if (request.to) {
          completedOrderIdsQuery.where('co.created_at', '<=', request.to)
        }

        const summaryRows = await db
          .from('customer_order_items as coi')
          .innerJoin('variations as v', 'v.id', 'coi.variation_id')
          .innerJoin('products as p', 'p.id', 'v.product_id')
          .leftJoin('categories as c', 'c.id', 'p.category_id')
          .whereIn('coi.order_id', completedOrderIdsQuery)
          .select('c.id as category_id', 'c.name as category_name')
          .sum('coi.quantity as total_quantity')
          .sum('coi.total_amount as total_revenue')
          .groupBy('c.id', 'c.name')

        itemSummary = summaryRows.map((row) => ({
          categoryId: row.category_id ? Number(row.category_id) : null,
          categoryName: row.category_name ?? 'Uncategorized',
          totalQuantitySold: Number(row.total_quantity || 0),
          totalRevenue: Number(Number(row.total_revenue || 0).toFixed(2)),
        }))
      }

      return itemSummary ? { ...orders.toJSON(), itemSummary } : orders
    } catch (error) {
      logger.error({ error }, 'Error fetching customer orders')
      throw error
    }
  }

  private resolveVariationUnitPrice(
    variation: Variation,
    warehouseId?: string | null,
    customerDiscount?: CustomerProductDiscount | null
  ): number {
    // 1. Customer Product Discount (Approved or Pending Adjustment)
    if (
      customerDiscount &&
      (customerDiscount.status === CustomerProductDiscountStatus.APPROVED ||
        customerDiscount.status === CustomerProductDiscountStatus.PENDING_ADJUSTMENT) &&
      customerDiscount.price !== null &&
      customerDiscount.price !== undefined
    ) {
      return Number(customerDiscount.price)
    }

    // 2. Warehouse-specific or Default Warehouse Price
    if (variation.prices && variation.prices.length > 0) {
      if (warehouseId) {
        const match = variation.prices.find((p) => p.warehouseId === warehouseId)
        if (match && match.price !== null) {
          return Number(match.price)
        }
      }
      const defaultWhPrice =
        variation.prices.find((p) => p.warehouse?.isDefault) ?? variation.prices[0]
      if (defaultWhPrice && defaultWhPrice.price !== null) {
        return Number(defaultWhPrice.price)
      }
    }

    // 3. Fallback SRP / Base Price
    return Number(variation.srp) || Number(variation.price) || 0
  }

  async store(data: CustomerOrderCreateRequest, userId?: string, actor?: User, ctx?: HttpContext) {
    logger.info({ data, userId }, 'Creating customer order')
    const order = await db.transaction(async (trx) => {
      const resolvedWarehouseId = data.warehouseId
      if (!resolvedWarehouseId) {
        throw new Error('Warehouse selection is required for customer order creation.')
      }

      // 1. Fetch variations with prices to calculate warehouse-specific prices reliably
      const variationIds = data.items.map((i: { variationId: number }) => i.variationId)
      const variations = await Variation.query({ client: trx })
        .whereIn('id', variationIds)
        .preload('product')
        .preload('prices', (pq) => {
          pq.preload('warehouse', (wq) => wq.select('id', 'name', 'is_default'))
        })

      // Batch-fetch active Customer Product Discounts for this customer
      const customerDiscountsMap = new Map<number, CustomerProductDiscount>()
      if (userId) {
        const discounts = await CustomerProductDiscount.query({ client: trx })
          .where('user_id', userId)
          .whereIn('status', [
            CustomerProductDiscountStatus.APPROVED,
            CustomerProductDiscountStatus.PENDING_ADJUSTMENT,
          ])
          .whereIn('variation_id', variationIds)
        for (const d of discounts) {
          customerDiscountsMap.set(d.variationId, d)
        }
      }

      let subtotal = 0
      const orderItemsData = data.items.map((item: { variationId: number; quantity: number }) => {
        const variation = variations.find((v) => v.id === item.variationId)
        if (!variation) throw new Error(`Variation ${item.variationId} not found`)

        const productIncrement = variation.product?.increment ?? 1
        if (productIncrement > 1 && item.quantity % productIncrement !== 0) {
          throw Object.assign(
            new Error(
              `Quantity for "${variation.product?.name ?? 'product'}" must be in multiples of ${productIncrement}. Received: ${item.quantity}.`
            ),
            { status: 422 }
          )
        }

        const customerDiscount = customerDiscountsMap.get(variation.id) ?? null
        const price = this.resolveVariationUnitPrice(
          variation,
          resolvedWarehouseId,
          customerDiscount
        )

        // Guard: reject checkout if the resolved selling price is zero.
        // This prevents ₱0 orders from accidental unpriced variations reaching checkout.
        if (price <= 0) {
          throw Object.assign(
            new Error(
              `Item "${variation.name || variation.sku}" has no valid selling price configured. Please contact support.`
            ),
            { status: 422 }
          )
        }

        const itemSubtotal = price * item.quantity

        subtotal += itemSubtotal

        return {
          variationId: item.variationId,
          quantity: item.quantity,
          unitPrice: price.toFixed(2),
          subtotal: itemSubtotal.toFixed(2),
          discountTotal: '0.00',
          totalAmount: itemSubtotal.toFixed(2),
          supply: SupplyType.GOOD,
          releasedQuantity: 0,
        }
      })

      // 2. Coupon logic — calculate discount based on coupon type
      let discountTotal = 0
      let couponCode: string | null = null
      let eligibleVariationIds: number[] | null = null
      if (data.customerCouponId) {
        const customerCoupon = await CustomerCoupon.query({ client: trx })
          .where('id', data.customerCouponId)
          .where('is_active', true)
          .first()

        if (customerCoupon) {
          const coupon = await Coupon.query({ client: trx })
            .where('id', customerCoupon.couponId)
            .preload('percentageCoupon')
            .preload('valueCoupon')
            .preload('categories')
            .preload('products')
            .firstOrFail()

          const todayStr = DateTime.now().toSQLDate()
          const isCouponActive =
            coupon.status === 'ACTIVE' &&
            (!coupon.validityStart || coupon.validityStart.toSQLDate()! <= todayStr!) &&
            (!coupon.validityEnd || coupon.validityEnd.toSQLDate()! >= todayStr!)

          if (isCouponActive) {
            couponCode = coupon.code

            // Determine eligible items and their subtotal
            let eligibleSubtotal = 0
            const hasProductRestrictions = coupon.products && coupon.products.length > 0
            const hasCategoryRestrictions = coupon.categories && coupon.categories.length > 0

            if (hasProductRestrictions) {
              const productIds = coupon.products.map((p) => p.id)
              const matchedIds: number[] = []

              for (const item of orderItemsData) {
                const variation = variations.find((v) => v.id === item.variationId)
                if (!variation) continue

                const isProductMatch = productIds.includes(variation.productId)

                if (isProductMatch) {
                  eligibleSubtotal += Number.parseFloat(item.subtotal)
                  matchedIds.push(item.variationId)
                }
              }
              eligibleVariationIds = matchedIds
            } else if (hasCategoryRestrictions) {
              const categoryIds = coupon.categories.map((c) => c.id)
              const matchedIds: number[] = []

              for (const item of orderItemsData) {
                const variation = variations.find((v) => v.id === item.variationId)
                if (!variation || !variation.product) continue

                const isCategoryMatch = categoryIds.includes(variation.product.categoryId)

                if (isCategoryMatch) {
                  eligibleSubtotal += Number.parseFloat(item.subtotal)
                  matchedIds.push(item.variationId)
                }
              }
              eligibleVariationIds = matchedIds
            } else {
              // No restrictions - all items are eligible
              eligibleSubtotal = subtotal
              eligibleVariationIds = null
            }

            // Validate minimum purchase amount against eligible subtotal
            const minPurchase = Number.parseFloat(coupon.minimumPurchaseAmount) || 0
            if (eligibleSubtotal >= minPurchase && eligibleSubtotal > 0) {
              if (coupon.couponType === CouponType.PERCENTAGE && coupon.percentageCoupon) {
                const rawPercentage = Number.parseFloat(coupon.percentageCoupon.percentage) || 0
                const percentage =
                  rawPercentage > 0 && rawPercentage <= 1 ? rawPercentage * 100 : rawPercentage
                discountTotal = eligibleSubtotal * (percentage / 100)
              } else if (coupon.couponType === CouponType.VALUE && coupon.valueCoupon) {
                const couponValue = Number.parseFloat(coupon.valueCoupon.value) || 0
                // Cap fixed value discount at the value of eligible items
                discountTotal = Math.min(eligibleSubtotal, couponValue)
              }

              // Cap discount at maximumDiscount if set
              if (coupon.maximumDiscount) {
                const maxDiscount = Number.parseFloat(coupon.maximumDiscount)
                if (discountTotal > maxDiscount) {
                  discountTotal = maxDiscount
                }
              }

              // Final safety check: discount should not exceed the subtotal of eligible items
              // (already handled for VALUE, but important for PERCENTAGE caps)
              if (discountTotal > eligibleSubtotal) {
                discountTotal = eligibleSubtotal
              }
            } else {
              logger.warn('Eligible subtotal does not meet minimum purchase amount for coupon', {
                eligibleSubtotal,
                minPurchase,
                couponCode: coupon.code,
              })
            }

            // Deactivate the customer coupon and record the discount
            customerCoupon.useTransaction(trx)
            customerCoupon.isActive = false
            customerCoupon.discountAmount = discountTotal.toFixed(2)
            await customerCoupon.save()
          } else {
            logger.warn('Attempted to redeem inactive or expired coupon during order placement', {
              couponId: coupon.id,
              code: coupon.code,
              status: coupon.status,
            })
          }
        }
      }

      // 2b. Apply customer profile percentage discount if configured
      if (userId) {
        const userProfile = await CustomerProfile.query({ client: trx })
          .where('userId', userId)
          .first()
        if (userProfile && userProfile.discount > 0) {
          const profileDiscountAmount = subtotal * (userProfile.discount / 100)
          if (profileDiscountAmount > discountTotal) {
            discountTotal = profileDiscountAmount
            eligibleVariationIds = null // profile discount applies across all items
          }
        }
      }

      // 2c. Distribute discountTotal across eligible order items
      if (discountTotal > 0 && subtotal > 0) {
        let distributedDiscount = 0
        const eligibleItems = orderItemsData.filter((item) => {
          return !eligibleVariationIds || eligibleVariationIds.includes(item.variationId)
        })
        const totalEligibleSubtotal = eligibleItems.reduce(
          (acc, item) => acc + Number.parseFloat(item.subtotal),
          0
        )

        if (totalEligibleSubtotal > 0) {
          eligibleItems.forEach((item, index) => {
            const itemSubtotalNum = Number.parseFloat(item.subtotal)
            let itemDiscount: number
            if (index === eligibleItems.length - 1) {
              itemDiscount = Math.max(
                0,
                Number.parseFloat((discountTotal - distributedDiscount).toFixed(2))
              )
            } else {
              itemDiscount = Number.parseFloat(
                ((itemSubtotalNum / totalEligibleSubtotal) * discountTotal).toFixed(2)
              )
              distributedDiscount += itemDiscount
            }
            item.discountTotal = itemDiscount.toFixed(2)
            item.totalAmount = Math.max(0, itemSubtotalNum - itemDiscount).toFixed(2)
          })
        }
      }

      // 3. Calculate Shipping / Delivery Fee
      let shippingAmount = 0
      let shippingCityCode: string | null = null

      if (data.shippingMethod === DeliveryMethod.DELIVERY) {
        let resolvedCityCode: string | null = data.cityCode || null

        if (!resolvedCityCode && data.shippingAddressId) {
          const address = await Address.find(data.shippingAddressId)
          if (address) {
            if (address.cityMunicipalityCode) {
              resolvedCityCode = address.cityMunicipalityCode
            } else if (address.cityMunicipality) {
              const cityMatch = await PsgcCityMunicipality.query()
                .whereRaw('LOWER(name) = ?', [address.cityMunicipality.trim().toLowerCase()])
                .first()
              resolvedCityCode = cityMatch?.code || null
            }
          }
        }

        if (!resolvedCityCode && userId) {
          const profile = await CustomerProfile.query({ client: trx })
            .where('userId', userId)
            .preload('shippingAddress')
            .first()
          if (profile?.shippingAddress?.cityMunicipalityCode) {
            resolvedCityCode = profile.shippingAddress.cityMunicipalityCode
          }
        }

        shippingCityCode = resolvedCityCode

        try {
          const feeResult = await this.shippingZones.calculateFee({
            warehouseId: resolvedWarehouseId,
            cityCode: resolvedCityCode || '',
            variationIds,
          })
          shippingAmount = Number(feeResult.cost) || 0
        } catch (feeError) {
          logger.warn('Failed to calculate exact shipping fee, using fallback: ', feeError)
          shippingAmount = 0
        }
      }

      // 4. Create Order
      let customerEmail = data.customerEmail
      let customerPhone = data.customerPhone

      if (userId) {
        const user = await User.query({ client: trx }).where('id', userId).first()
        if (user) {
          customerEmail = customerEmail || user.email
          customerPhone = customerPhone || user.contactNo || undefined
        }
      }

      const VAT_RATE = 0.12
      const taxableAmount = subtotal - discountTotal
      const vatAmount = Number((taxableAmount * VAT_RATE).toFixed(2))
      const totalAmount = Number((taxableAmount + vatAmount + shippingAmount).toFixed(2))
      const createdOrder = await CustomerOrder.create(
        {
          userId,
          agentId: null,
          warehouseId: resolvedWarehouseId,
          shippingAddress: data.shippingAddress,
          billingAddress: data.billingAddress,
          customerEmail,
          customerPhone,
          shippingMethod: data.shippingMethod,
          subtotal: subtotal.toFixed(2),
          discountTotal: discountTotal.toFixed(2),
          vatAmount: vatAmount.toFixed(2),
          totalAmount: totalAmount.toFixed(2),
          customerCouponId: data.customerCouponId,
          couponCode,
          shippingAmount: shippingAmount.toFixed(2),
          shippingCityCode,
          shippingAddressId: data.shippingAddressId ?? null,
          isDirectCheckout: data.isDirectCheckout ?? false,
          paymentMethodType: data.paymentMethodType ?? null,
          channelCode: data.channelCode ?? null,
        },
        { client: trx }
      )
      await createdOrder.refresh()

      if (data.customerCouponId) {
        await CustomerCoupon.query({ client: trx })
          .where('id', data.customerCouponId)
          .update({ orderId: createdOrder.id })
      }

      // 4. Create Items
      await createdOrder.useTransaction(trx).related('items').createMany(orderItemsData)

      const isWalletPayment =
        data.paymentMethodType === 'PENTACORE_WALLET' || data.paymentMethodType === 'EWALLET'

      if (isWalletPayment) {
        if (!userId) {
          throw new Error('A logged-in user account is required to pay with E-Wallet.')
        }

        const profile = await CustomerProfile.query({ client: trx })
          .where('userId', userId)
          .forUpdate()
          .firstOrFail()

        if (Number(profile.walletBalance) < totalAmount) {
          throw new Error(
            `Insufficient wallet balance. Current: ₱${Number(profile.walletBalance).toFixed(2)}, Required: ₱${totalAmount.toFixed(2)}`
          )
        }

        // Deduct wallet balance
        profile.walletBalance = Number(profile.walletBalance) - totalAmount
        await profile.useTransaction(trx).save()

        // Create transaction record
        await WalletTransaction.create(
          {
            userId,
            type: WalletTransactionType.PAYMENT,
            requestedAmount: totalAmount,
            approvedAmount: totalAmount,
            balanceAfter: Number(profile.walletBalance),
            description: `Order Payment #${createdOrder.id}`,
            referenceId: createdOrder.id,
          },
          { client: trx }
        )

        // Create approved PaymentApproval
        const approval = await PaymentApproval.create(
          {
            targetType: PaymentApprovalType.CUSTOMER_ORDER_PAYMENT,
            targetId: createdOrder.id,
            status: PaymentApprovalStatus.APPROVED,
            channel: PaymentChannel.DIRECT_BANK,
            destination: PaymentDestination.BPI,
            requestedByUserId: userId,
            source: 'ewallet',
            amount: totalAmount,
            paymentMethod: 'PENTACORE_WALLET',
          },
          { client: trx }
        )

        await PaymentApprovalHistory.create(
          {
            approvalId: approval.id,
            status: PaymentApprovalStatus.APPROVED,
            decidedByUserId: userId,
            decidedAt: DateTime.now(),
            decisionNote: 'Auto-approved via E-Wallet balance',
          },
          { client: trx }
        )

        // Apply approval: marks isPaymentApproved=true, reserves stock, and triggers fulfillment allocations
        await this.paymentApprovals.applyApproval(trx, approval)
      } else {
        // Standard Manual Bank/Cash payment: Order starts as pending payment (customer will upload payment proof)
        await OrderStatusHistory.create(
          {
            orderId: createdOrder.id,
            status: CustomerOrderStatus.PENDING_PAYMENT,
          },
          { client: trx }
        )
      }

      // 6. Clear cart immediately for orders placed by logged-in customers
      if (userId) {
        logger.info(
          { orderId: createdOrder.id, userId },
          'Clearing cart immediately after order creation'
        )
        await this.cartItems.removeItemsByVariations(userId, data.items, trx)
      }

      return createdOrder
    })

    logger.info('Customer order created and committed successfully', { orderId: order.id })
    await order.load('statusHistory')

    if (actor) {
      await this.audit.log(actor, {
        event: 'customer_order.created',
        auditableType: 'CustomerOrder',
        auditableId: order.id,
        newValues: order.toJSON(),
        ctx,
      })
    }

    return order
  }

  applyOrderIdentifier(query: any, orderId: string): void {
    const trimmed = orderId.trim()
    const ordMatch = trimmed.match(/^ORD-0*(\d+)$/i)

    query.where((q: any) => {
      // 1. Check for ORD-XXXX tracking ID first
      if (ordMatch) {
        q.where('tracking_id_number', Number.parseInt(ordMatch[1], 10))
        return
      }

      // 2. Check for numeric tracking ID
      if (/^\d+$/.test(trimmed)) {
        q.where('tracking_id_number', Number.parseInt(trimmed, 10))
        return
      }

      // 3. Check for valid UUID before querying UUID column
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(trimmed)
      if (isUuid) {
        q.where('id', trimmed)
        return
      }

      // 4. Unknown/malformed identifier -> 0 rows (returns 404 cleanly)
      q.whereRaw('1 = 0')
    })
  }

  async show(orderId: string, userId?: string) {
    logger.info({ orderId, userId }, 'Fetching customer order details')
    try {
      const query = CustomerOrder.query()
      this.applyOrderIdentifier(query, orderId)
      query
        .preload('statusHistory', (q) => q.orderBy('created_at', 'desc'))
        .preload('warehouse', (wq) => wq.preload('address'))
        .preload('customerCoupon')
        .preload('agent')
        .preload('paymentApprovals', (q) =>
          q
            .orderBy('created_at', 'desc')
            .limit(1)
            .preload('histories', (hq) => hq.orderBy('created_at', 'desc'))
        )
        .preload('customer', (q) => q.preload('customerProfile'))
        .preload('items', (itemsQuery) => {
          itemsQuery.preload('variation', (variationQuery) => {
            variationQuery.preload('image')
            variationQuery.preload('attributeValues', (avq) => {
              avq.preload('attribute')
            })
            variationQuery.preload('product', (productQuery) => {
              productQuery.preload('imagesRelation')
              productQuery.preload('thumbnail')
              productQuery.preload('category')
              productQuery.preload('returnPolicy')
            })
          })
        })
        .preload('releaseForms', (rfQuery) => {
          rfQuery
            .orderBy('created_at', 'desc')
            .preload('deliveries', (dQuery) => dQuery.orderBy('created_at', 'desc'))
            .preload('items')
            .preload('releaser')
            .preload('checker')
        })

      if (userId) {
        query.where('user_id', userId)
      }

      const order = await query.firstOrFail()

      // If order is pending payment and has a Xendit ID, try to sync its status.
      // This is helpful for local development where webhooks can't reach localhost,
      // and as a fallback in production if webhooks are delayed.
      if (order.status === CustomerOrderStatus.PENDING_PAYMENT && order.xenditId) {
        await this.syncWithXendit(order)
        // Reload relations if sync might have added an approval
        await order.load('paymentApprovals', (q) =>
          q
            .orderBy('created_at', 'desc')
            .limit(1)
            .preload('histories', (hq) => hq.orderBy('created_at', 'desc'))
        )
        await order.load('statusHistory', (q) => q.orderBy('created_at', 'desc'))
      }

      logger.info('Customer order details fetched successfully')
      return order
    } catch (error) {
      logger.error('Error fetching customer order details:', error)
      throw error
    }
  }

  async update(
    orderId: string,
    data: CustomerOrderUpdateRequest,
    role: 'customer' | 'employee',
    actor?: User,
    ctx?: HttpContext
  ) {
    logger.info('Updating customer order %s as %s', orderId, role)
    const unauthorizedFields = [
      'warehouseId',
      'shippingAddress',
      'billingAddress',
      'customerEmail',
      'customerPhone',
      'shippingMethod',
      'customerCouponId',
      'items',
    ] as const

    if (role === 'employee') {
      for (const field of unauthorizedFields) {
        if ((data as Record<string, unknown>)[field] !== undefined) {
          throw new Error(
            `Employees are only authorized to update the order status. Field '${field}' is not allowed.`
          )
        }
      }
    }

    let oldValues: Record<string, unknown> = {}
    const order = await db.transaction(async (trx) => {
      const query = CustomerOrder.query({ client: trx })
      this.applyOrderIdentifier(query, orderId)
      const trxOrder = await query.preload('items').preload('statusHistory').firstOrFail()

      oldValues = trxOrder.toJSON()

      if (role === 'employee') {
        if (data.status) {
          if (
            !trxOrder.isPaymentApproved &&
            this.paymentApprovalRequiredStatuses.has(data.status)
          ) {
            throw new Error(`Cannot set status to '${data.status}' before payment is approved.`)
          }

          logger.info('Employee updating order status to %s', data.status)
          await OrderStatusHistory.create(
            { orderId: trxOrder.id, status: data.status, notes: data.notes ?? null },
            { client: trx }
          )

          if (data.status === CustomerOrderStatus.DELIVERED && trxOrder.userId) {
            this.notifications
              .create({
                userId: trxOrder.userId,
                title: 'Order Delivered',
                content: `Your order ${trxOrder.trackingId} has been delivered! Please confirm receipt in your account.`,
                actionUrl: `/account/orders/${trxOrder.id}/details`,
                notificationType: 'ORDER_DELIVERED',
              })
              .catch((err) => logger.error({ err }, 'Failed to send order delivered notification'))
          } else if (data.status === CustomerOrderStatus.COMPLETED && trxOrder.userId) {
            this.notifications
              .create({
                userId: trxOrder.userId,
                title: 'Order Completed',
                content: `Your order ${trxOrder.trackingId} has been completed. Thank you for your purchase!`,
                actionUrl: `/account/orders/${trxOrder.id}/details`,
                notificationType: 'ORDER_COMPLETED',
              })
              .catch((err) => logger.error({ err }, 'Failed to send order completed notification'))
          } else if (data.status === CustomerOrderStatus.FOR_DELIVERY) {
            await trxOrder.load('releaseForms', (rq) => rq.preload('deliveries'))
            if (trxOrder.releaseForms) {
              for (const rf of trxOrder.releaseForms) {
                const activeDelivery = rf.deliveries.find(
                  (d) => d.status === DeliveryStatus.IN_TRANSIT
                )
                if (activeDelivery) {
                  activeDelivery.status = DeliveryStatus.FOR_REDELIVERY
                  activeDelivery.note = data.notes ?? 'Transit cancelled / returned for redelivery'
                  activeDelivery.useTransaction(trx)
                  await activeDelivery.save()
                } else if (rf.deliveries.length > 0) {
                  const newDel = new Delivery()
                  newDel.releaseId = rf.id
                  newDel.status = DeliveryStatus.FOR_REDELIVERY
                  newDel.note = data.notes ?? 'Returned for redelivery'
                  newDel.useTransaction(trx)
                  await newDel.save()
                }
              }
            }

            if (trxOrder.userId) {
              const forDeliveryNoticeContent = data.notes
                ? `Delivery for your order ${trxOrder.trackingId} was rescheduled: ${data.notes}. Our team will re-dispatch your package soon.`
                : `Delivery for your order ${trxOrder.trackingId} was not completed and has been returned for rescheduled delivery.`
              this.notifications
                .create({
                  userId: trxOrder.userId,
                  title: 'Delivery Rescheduled',
                  content: forDeliveryNoticeContent,
                  actionUrl: `/account/orders/${trxOrder.id}/details`,
                  notificationType: 'ORDER_FOR_DELIVERY',
                })
                .catch((err) =>
                  logger.error({ err }, 'Failed to send delivery rescheduled notification')
                )
            }
          } else if (data.status === CustomerOrderStatus.IN_TRANSIT) {
            await trxOrder.load('releaseForms', (rq) => rq.preload('deliveries'))
            if (trxOrder.releaseForms) {
              for (const rf of trxOrder.releaseForms) {
                const existing = rf.deliveries.find(
                  (d) => d.status === DeliveryStatus.FOR_REDELIVERY
                )
                if (existing) {
                  existing.status = DeliveryStatus.IN_TRANSIT
                  existing.note = data.notes ?? 'Re-dispatched for delivery'
                  existing.useTransaction(trx)
                  await existing.save()
                } else if (rf.deliveries.length === 0) {
                  const newDel = new Delivery()
                  newDel.releaseId = rf.id
                  newDel.status = DeliveryStatus.IN_TRANSIT
                  newDel.note = data.notes ?? 'Dispatched for delivery'
                  newDel.useTransaction(trx)
                  await newDel.save()
                }
              }
            }

            if (trxOrder.userId) {
              this.notifications
                .create({
                  userId: trxOrder.userId,
                  title: 'Order Out for Delivery',
                  content: `Your order ${trxOrder.trackingId} is out for delivery! Please prepare to receive it today.`,
                  actionUrl: `/account/orders/${trxOrder.id}/details`,
                  notificationType: 'ORDER_IN_TRANSIT',
                })
                .catch((err) => logger.error({ err }, 'Failed to send in-transit notification'))
            }
          }

          if (data.status === CustomerOrderStatus.CANCELLED) {
            logger.info('Order cancelled, unreserving stock and deallocating')
            await this.fulfillment.deallocateOrder(trxOrder, trx)
            for (const item of trxOrder.items) {
              if (trxOrder.warehouseId) {
                await this.stocks.unreserveStock(
                  trxOrder.warehouseId,
                  item.variationId!,
                  item.quantity!,
                  trx,
                  { allowPartial: true }
                )
              }
            }

            // Reject any pending payment approvals
            const pendingApprovals = await PaymentApproval.query({ client: trx })
              .where('targetId', trxOrder.id)
              .whereIn('targetType', [
                PaymentApprovalType.CUSTOMER_ORDER_PAYMENT,
                PaymentApprovalType.QUOTATION_PAYMENT,
              ])
              .where('status', PaymentApprovalStatus.PENDING)

            for (const pa of pendingApprovals) {
              pa.status = PaymentApprovalStatus.CANCELLED
              await pa.useTransaction(trx).save()

              const activeHistory = await PaymentApprovalHistory.query({ client: trx })
                .where('approval_id', pa.id)
                .whereIn('status', [
                  PaymentApprovalStatus.PENDING,
                  PaymentApprovalStatus.FOR_RESUBMISSION,
                ])
                .orderBy('created_at', 'desc')
                .first()

              if (activeHistory) {
                activeHistory.status = PaymentApprovalStatus.CANCELLED
                activeHistory.decisionNote =
                  'Cancelled automatically because the order was cancelled'
                activeHistory.decidedAt = DateTime.now()
                activeHistory.decidedByUserId = actor?.id ?? null
                await activeHistory.useTransaction(trx).save()
              } else {
                await PaymentApprovalHistory.create(
                  {
                    approvalId: pa.id,
                    status: PaymentApprovalStatus.CANCELLED,
                    decisionNote: 'Cancelled automatically because the order was cancelled',
                    decidedAt: DateTime.now(),
                    decidedByUserId: actor?.id ?? null,
                  },
                  { client: trx }
                )
              }
            }

            // Restore coupon
            if (trxOrder.customerCouponId) {
              await CustomerCoupon.query({ client: trx })
                .where('id', trxOrder.customerCouponId)
                .update({ isActive: true, orderId: null, discountAmount: null })
            }
          }
        }
      } else if (role === 'customer') {
        if (data.status !== undefined) {
          if (
            data.status === CustomerOrderStatus.COMPLETED &&
            trxOrder.status === CustomerOrderStatus.DELIVERED
          ) {
            logger.info('Customer confirming receipt, updating order status to COMPLETED')
            await OrderStatusHistory.create(
              { orderId: trxOrder.id, status: CustomerOrderStatus.COMPLETED },
              { client: trx }
            )
            if (trxOrder.userId) {
              this.notifications
                .create({
                  userId: trxOrder.userId,
                  title: 'Order Completed',
                  content: `Your order ${trxOrder.trackingId} has been successfully completed. Thank you for your purchase!`,
                  actionUrl: `/account/orders/${trxOrder.id}/details`,
                  notificationType: 'ORDER_COMPLETED',
                })
                .catch((err) =>
                  logger.error({ err }, 'Failed to send order completed notification')
                )
            }
          } else {
            throw new Error('Customers are not authorized to update the order status directly.')
          }
        }

        const otherFields = Object.keys(data).filter(
          (k) => k !== 'status' && (data as any)[k] !== undefined
        )
        if (
          otherFields.length > 0 &&
          trxOrder.status !== CustomerOrderStatus.PENDING &&
          trxOrder.status !== CustomerOrderStatus.PENDING_PAYMENT &&
          trxOrder.status !== null
        ) {
          throw new Error('Customers can only update orders in PENDING or PENDING_PAYMENT status')
        }

        // Update basic info
        if (data.shippingAddress) trxOrder.shippingAddress = data.shippingAddress
        if (data.billingAddress) trxOrder.billingAddress = data.billingAddress
        if (data.customerEmail) trxOrder.customerEmail = data.customerEmail
        if (data.customerPhone) trxOrder.customerPhone = data.customerPhone
        if (data.shippingMethod) trxOrder.shippingMethod = data.shippingMethod
        if (data.warehouseId) trxOrder.warehouseId = data.warehouseId

        // Handle items update
        if (data.items) {
          logger.info('Customer updating order items')
          // 1. Unreserve all existing items
          for (const item of trxOrder.items) {
            await this.stocks.unreserveStock(
              trxOrder.warehouseId!,
              item.variationId!,
              item.quantity!,
              trx,
              { allowPartial: true }
            )
          }

          // 2. Clear existing items
          await trxOrder.related('items').query().delete()

          // 3. Add new items and reserve stock
          let totalAmount = 0
          for (const newItem of data.items) {
            const variation = await Variation.query({ client: trx })
              .where('id', newItem.variationId)
              .preload('prices', (pq) => {
                pq.preload('warehouse', (wq) => wq.select('id', 'name', 'is_default'))
              })
              .firstOrFail()

            const customerDiscount = trxOrder.userId
              ? await CustomerProductDiscount.query({ client: trx })
                  .where('user_id', trxOrder.userId)
                  .where('variation_id', newItem.variationId)
                  .whereIn('status', [
                    CustomerProductDiscountStatus.APPROVED,
                    CustomerProductDiscountStatus.PENDING_ADJUSTMENT,
                  ])
                  .first()
              : null

            const unitPriceVal = this.resolveVariationUnitPrice(
              variation,
              trxOrder.warehouseId,
              customerDiscount
            )
            const subtotal = unitPriceVal * newItem.quantity
            totalAmount += subtotal

            await trxOrder.related('items').create(
              {
                variationId: newItem.variationId,
                quantity: newItem.quantity,
                unitPrice: unitPriceVal.toFixed(2),
                subtotal: subtotal.toFixed(2),
                totalAmount: subtotal.toFixed(2), // For now, assume no per-item discount without a coupon recalculation
              },
              { client: trx }
            )

            await this.stocks.reserveStock(
              trxOrder.warehouseId!,
              newItem.variationId,
              newItem.quantity,
              trx,
              SupplyType.GOOD,
              true
            )
          }

          trxOrder.totalAmount = totalAmount.toString()
        }

        await trxOrder.useTransaction(trx).save()
      }

      await trxOrder.load('statusHistory', (q) => q.orderBy('created_at', 'desc'))
      return trxOrder
    })

    logger.info('Customer order %s updated successfully', orderId)

    if (actor) {
      await this.audit.log(actor, {
        event: 'customer_order.updated',
        auditableType: 'CustomerOrder',
        auditableId: order.id,
        oldValues,
        newValues: order.toJSON(),
        ctx,
      })
    }

    return order
  }

  async cancelRequest(orderId: string, userId?: string, actor?: User, ctx?: HttpContext) {
    logger.info('Requesting cancellation for order %s (userId: %s)', orderId, userId)
    let oldValues: Record<string, unknown> = {}
    const order = await db.transaction(async (trx) => {
      const query = CustomerOrder.query({ client: trx })
      this.applyOrderIdentifier(query, orderId)
      const trxOrder = await query
        .preload('statusHistory', (q) => q.orderBy('created_at', 'desc'))
        .preload('items')
        .firstOrFail()

      oldValues = trxOrder.toJSON()

      if (userId && trxOrder.userId !== userId) {
        throw new Error('You are not authorized to cancel this order.')
      }

      if (
        trxOrder.status !== CustomerOrderStatus.PENDING &&
        trxOrder.status !== CustomerOrderStatus.PENDING_PAYMENT &&
        trxOrder.status !== CustomerOrderStatus.PAYMENT_RESUBMISSION
      ) {
        throw new Error('Only orders in pending or payment verification state can be cancelled.')
      }

      // Reject any pending or for-resubmission payment approvals
      const pendingApprovals = await PaymentApproval.query({ client: trx })
        .where('targetId', trxOrder.id)
        .whereIn('targetType', [
          PaymentApprovalType.CUSTOMER_ORDER_PAYMENT,
          PaymentApprovalType.QUOTATION_PAYMENT,
        ])
        .whereIn('status', [PaymentApprovalStatus.PENDING, PaymentApprovalStatus.FOR_RESUBMISSION])

      for (const pa of pendingApprovals) {
        pa.status = PaymentApprovalStatus.CANCELLED
        await pa.useTransaction(trx).save()

        const activeHistory = await PaymentApprovalHistory.query({ client: trx })
          .where('approval_id', pa.id)
          .whereIn('status', [
            PaymentApprovalStatus.PENDING,
            PaymentApprovalStatus.FOR_RESUBMISSION,
          ])
          .orderBy('created_at', 'desc')
          .first()

        if (activeHistory) {
          activeHistory.status = PaymentApprovalStatus.CANCELLED
          activeHistory.decisionNote =
            'Cancelled automatically because the customer cancelled the order'
          activeHistory.decidedAt = DateTime.now()
          activeHistory.decidedByUserId = actor?.id ?? null
          await activeHistory.useTransaction(trx).save()
        } else {
          await PaymentApprovalHistory.create(
            {
              approvalId: pa.id,
              status: PaymentApprovalStatus.CANCELLED,
              decisionNote: 'Cancelled automatically because the customer cancelled the order',
              decidedAt: DateTime.now(),
              decidedByUserId: actor?.id ?? null,
            },
            { client: trx }
          )
        }
      }

      // For unpaid orders, perform an immediate cancellation so failed/cancelled
      // payment attempts do not continue in fulfillment queues.
      if (
        (trxOrder.status === CustomerOrderStatus.PENDING_PAYMENT ||
          trxOrder.status === CustomerOrderStatus.PAYMENT_RESUBMISSION) &&
        !trxOrder.isPaymentApproved
      ) {
        await OrderStatusHistory.create(
          {
            orderId: trxOrder.id,
            status: CustomerOrderStatus.CANCELLED,
          },
          { client: trx }
        )

        if (trxOrder.customerCouponId) {
          await CustomerCoupon.query({ client: trx })
            .where('id', trxOrder.customerCouponId)
            .update({ isActive: true, orderId: null, discountAmount: null })
        }

        return trxOrder
      }

      await OrderStatusHistory.create(
        {
          orderId: trxOrder.id,
          status: CustomerOrderStatus.CANCEL_REQUESTED,
        },
        { client: trx }
      )

      return trxOrder
    })

    logger.info('Cancel request submitted for order %s', orderId)
    await order.load('statusHistory', (q) => q.orderBy('created_at', 'desc'))

    if (actor) {
      await this.audit.log(actor, {
        event: 'customer_order.cancel_requested',
        auditableType: 'CustomerOrder',
        auditableId: order.id,
        oldValues,
        newValues: order.toJSON(),
        ctx,
      })
    }

    return order
  }

  async submitPaymentProof(
    orderId: string,
    userId: string,
    payload?: SubmitPaymentProofRequest
  ): Promise<CustomerOrder> {
    logger.info('CustomerOrdersService submitPaymentProof called', { orderId, userId, payload })
    const trx = await db.transaction()

    try {
      const query = CustomerOrder.query({ client: trx })
      this.applyOrderIdentifier(query, orderId)
      const order = await query
        .where('user_id', userId)
        .preload('statusHistory', (q) => q.orderBy('created_at', 'desc'))
        .firstOrFail()

      if (
        order.status !== CustomerOrderStatus.PENDING_PAYMENT &&
        order.status !== CustomerOrderStatus.PENDING &&
        order.status !== CustomerOrderStatus.PAYMENT_RESUBMISSION
      ) {
        throw new Error(
          `Cannot submit payment proof for order ${orderId}: status is ${order.status}`
        )
      }

      const existingApproval = await PaymentApproval.query({ client: trx })
        .where('targetId', order.id)
        .first()

      const proofFile = await this.filesService.findForResource(
        FileResourceType.CUSTOMER_ORDER,
        order.id,
        FileType.PAYMENT_RECEIPT
      )
      const proofUrl = proofFile ? await this.filesService.getUrl(proofFile) : null

      let approval: PaymentApproval
      if (existingApproval) {
        if (existingApproval.status === PaymentApprovalStatus.PENDING) {
          throw new Error(`A payment approval request is already pending for order ${orderId}`)
        }
        if (existingApproval.status === PaymentApprovalStatus.APPROVED) {
          throw new Error(`Payment has already been approved for order ${orderId}`)
        }

        const channel = payload?.channel ?? payload?.paymentChannel ?? existingApproval.channel
        const destination =
          payload?.destination ?? payload?.paymentDestination ?? existingApproval.destination
        const derivedMethod = resolvePaymentMethodFromChannel(channel)

        existingApproval.status = PaymentApprovalStatus.PENDING
        existingApproval.channel = channel
        existingApproval.destination = destination
        existingApproval.amount = Number(order.totalAmount)
        existingApproval.paymentMethod = derivedMethod
        await existingApproval.useTransaction(trx).save()
        approval = existingApproval

        order.paymentMethodType = derivedMethod
        await order.useTransaction(trx).save()
      } else {
        const channel = payload?.channel ?? payload?.paymentChannel ?? PaymentChannel.DIRECT_BANK
        const destination =
          payload?.destination ?? payload?.paymentDestination ?? PaymentDestination.BPI
        const derivedMethod = resolvePaymentMethodFromChannel(channel)

        approval = await PaymentApproval.create(
          {
            targetType: PaymentApprovalType.CUSTOMER_ORDER_PAYMENT,
            targetId: order.id,
            status: PaymentApprovalStatus.PENDING,
            channel,
            destination,
            requestedByUserId: userId,
            source: 'customer_upload',
            amount: Number(order.totalAmount),
            paymentMethod: derivedMethod,
          },
          { client: trx }
        )

        order.paymentMethodType = derivedMethod
        await order.useTransaction(trx).save()
      }

      await PaymentApprovalHistory.create(
        {
          approvalId: approval.id,
          status: PaymentApprovalStatus.PENDING,
          proofUrl,
        },
        { client: trx }
      )

      await OrderStatusHistory.create(
        {
          orderId: order.id,
          status: CustomerOrderStatus.PENDING_PAYMENT,
        },
        { client: trx }
      )

      await trx.commit()
      logger.info('Payment proof submitted successfully', { orderId: order.id })
      await order.load('statusHistory', (q) => q.orderBy('created_at', 'desc'))
      return order
    } catch (error) {
      await trx.rollback()
      throw error
    }
  }

  async approveCancelRequest(orderId: string, actor?: User, ctx?: HttpContext) {
    logger.info('Employee approving cancel request for order %s', orderId)
    let oldValues: Record<string, unknown> = {}
    const order = await db.transaction(async (trx) => {
      const query = CustomerOrder.query({ client: trx })
      this.applyOrderIdentifier(query, orderId)
      const trxOrder = await query
        .preload('statusHistory', (q) => q.orderBy('created_at', 'desc'))
        .preload('items')
        .firstOrFail()

      oldValues = trxOrder.toJSON()

      if (trxOrder.status !== CustomerOrderStatus.CANCEL_REQUESTED) {
        throw new Error(
          'Only orders with CANCEL_REQUESTED status can be approved for cancellation.'
        )
      }

      await OrderStatusHistory.create(
        { orderId: trxOrder.id, status: CustomerOrderStatus.CANCELLED },
        { client: trx }
      )

      // Reject any pending payment approvals
      const pendingApprovals = await PaymentApproval.query({ client: trx })
        .where('targetId', trxOrder.id)
        .whereIn('targetType', [
          PaymentApprovalType.CUSTOMER_ORDER_PAYMENT,
          PaymentApprovalType.QUOTATION_PAYMENT,
        ])
        .where('status', PaymentApprovalStatus.PENDING)

      for (const pa of pendingApprovals) {
        pa.status = PaymentApprovalStatus.CANCELLED
        await pa.useTransaction(trx).save()

        const activeHistory = await PaymentApprovalHistory.query({ client: trx })
          .where('approval_id', pa.id)
          .whereIn('status', [
            PaymentApprovalStatus.PENDING,
            PaymentApprovalStatus.FOR_RESUBMISSION,
          ])
          .orderBy('created_at', 'desc')
          .first()

        if (activeHistory) {
          activeHistory.status = PaymentApprovalStatus.CANCELLED
          activeHistory.decisionNote =
            'Cancelled automatically because the order cancellation was approved'
          activeHistory.decidedAt = DateTime.now()
          activeHistory.decidedByUserId = actor?.id ?? null
          await activeHistory.useTransaction(trx).save()
        } else {
          await PaymentApprovalHistory.create(
            {
              approvalId: pa.id,
              status: PaymentApprovalStatus.CANCELLED,
              decisionNote: 'Cancelled automatically because the order cancellation was approved',
              decidedAt: DateTime.now(),
              decidedByUserId: actor?.id ?? null,
            },
            { client: trx }
          )
        }
      }

      for (const item of trxOrder.items) {
        if (trxOrder.warehouseId) {
          await this.stocks.unreserveStock(
            trxOrder.warehouseId,
            item.variationId!,
            item.quantity!,
            trx,
            { allowPartial: true }
          )
        }
      }

      // Restore the coupon so the customer can reuse it on a future order
      if (trxOrder.customerCouponId) {
        logger.info('Restoring coupon after cancel approval %s', trxOrder.customerCouponId)
        await CustomerCoupon.query({ client: trx })
          .where('id', trxOrder.customerCouponId)
          .update({ isActive: true, orderId: null, discountAmount: null })
      }

      // Deallocate and re-distribute freed stock to next-in-line orders
      await this.fulfillment.deallocateOrder(trxOrder, trx)

      return trxOrder
    })

    logger.info('Cancel request approved for order %s', orderId)
    await order.load('statusHistory', (q) => q.orderBy('created_at', 'desc'))

    if (actor) {
      await this.audit.log(actor, {
        event: 'customer_order.cancel_approved',
        auditableType: 'CustomerOrder',
        auditableId: order.id,
        oldValues,
        newValues: order.toJSON(),
        ctx,
      })
    }

    return order
  }

  async confirmCancelRequest(orderId: string, actor?: User, ctx?: HttpContext) {
    logger.info('Employee rejecting cancel request for order %s', orderId)
    let oldValues: Record<string, unknown> = {}
    const order = await db.transaction(async (trx) => {
      const query = CustomerOrder.query({ client: trx })
      this.applyOrderIdentifier(query, orderId)
      const trxOrder = await query
        .preload('statusHistory', (q) => q.orderBy('created_at', 'desc'))
        .firstOrFail()

      oldValues = trxOrder.toJSON()

      if (trxOrder.status !== CustomerOrderStatus.CANCEL_REQUESTED) {
        throw new Error('Only orders with CANCEL_REQUESTED status can be rejected.')
      }

      await OrderStatusHistory.create(
        { orderId: trxOrder.id, status: CustomerOrderStatus.PENDING },
        { client: trx }
      )

      return trxOrder
    })

    logger.info('Cancel request rejected, order %s restored to PENDING', orderId)
    await order.load('statusHistory', (q) => q.orderBy('created_at', 'desc'))

    if (actor) {
      await this.audit.log(actor, {
        event: 'customer_order.cancel_rejected',
        auditableType: 'CustomerOrder',
        auditableId: order.id,
        oldValues,
        newValues: order.toJSON(),
        ctx,
      })
    }

    return order
  }

  // private async determineOptimalWarehouse(
  //   variationIds: number[],
  //   items: Array<{ variationId: number; quantity: number }>,
  //   trx: import('@adonisjs/lucid/types/database').TransactionClientContract
  // ): Promise<string> {
  //   const warehouses = await Warehouse.query({ client: trx })
  //     .withScopes((scopes) => scopes.ignoreDeleted())
  //     .where('is_active', true)
  //     .orderBy('created_at', 'asc')
  //
  //   if (warehouses.length === 0) {
  //     throw new Error('No active warehouses available for delivery order routing.')
  //   }
  //
  //   // If only one warehouse exists, short-circuit
  //   if (warehouses.length === 1) {
  //     return warehouses[0].id
  //   }
  //
  //   // Fetch all relevant stock rows across all warehouses for the requested variations
  //   const stockRows = await WarehouseStock.query({ client: trx })
  //     .whereIn(
  //       'warehouse_id',
  //       warehouses.map((w) => w.id)
  //     )
  //     .whereIn('variation_id', variationIds)
  //
  //   // Score each warehouse
  //   const scores = warehouses.map((warehouse) => {
  //     let fulfillmentScore = 0
  //
  //     for (const cartItem of items) {
  //       const stock = stockRows.find(
  //         (s) => s.warehouseId === warehouse.id && s.variationId === cartItem.variationId
  //       )
  //       const available = stock ? Math.max(0, stock.good - stock.reserved) : 0
  //       // Add the number of units this warehouse can satisfy (capped at requested qty)
  //       fulfillmentScore += Math.min(available, cartItem.quantity)
  //     }
  //
  //     // Tie-breaker: total "good" stock volume across all products in this warehouse
  //     const totalVolume = stockRows
  //       .filter((s) => s.warehouseId === warehouse.id)
  //       .reduce((sum, s) => sum + s.good, 0)
  //
  //     return {
  //       warehouseId: warehouse.id,
  //       fulfillmentScore,
  //       totalVolume,
  //     }
  //   })
  //
  //   // Sort: highest fulfillment score first, then highest volume, then first created (already ordered by created_at)
  //   scores.sort((a, b) => {
  //     if (b.fulfillmentScore !== a.fulfillmentScore) return b.fulfillmentScore - a.fulfillmentScore
  //     if (b.totalVolume !== a.totalVolume) return b.totalVolume - a.totalVolume
  //     return 0 // preserve original order (earliest created first)
  //   })
  //
  //   const winner = scores[0]
  //   logger.info('Smart routing warehouse scores', {
  //     scores,
  //     winner: winner.warehouseId,
  //   })
  //
  //   return winner.warehouseId
  // }

  /**
   * Proactively fetches the latest status from Xendit and updates the order/approvals if needed.
   */
  private async syncWithXendit(order: CustomerOrder) {
    if (!order.xenditId) return

    paymentLogger.info({ orderId: order.id, xenditId: order.xenditId }, 'Syncing order with Xendit')

    const xenditPayment = await this.payments.getPaymentRequest(order.xenditId)
    if (!xenditPayment) return

    paymentLogger.info(
      { orderId: order.id, xenditStatus: xenditPayment.status },
      'Xendit sync response'
    )

    if (xenditPayment.status === 'SUCCEEDED') {
      // Check if approval already exists
      const existing = await PaymentApproval.query()
        .where('targetType', PaymentApprovalType.CUSTOMER_ORDER_PAYMENT)
        .where('targetId', order.id)
        .first()

      if (!existing) {
        paymentLogger.info(
          { orderId: order.id },
          'Sync found successful payment, creating approval'
        )
        try {
          const approval = await PaymentApproval.create({
            targetType: PaymentApprovalType.CUSTOMER_ORDER_PAYMENT,
            targetId: order.id,
            status: PaymentApprovalStatus.PENDING,
            channel: PaymentChannel.DIRECT_BANK,
            destination: PaymentDestination.BPI,
            requestedByUserId: order.userId ?? null,
            source: 'xendit_sync',
            xenditReferenceId: xenditPayment.referenceId,
            xenditPaymentId: xenditPayment.id,
            amount: xenditPayment.amount,
            paymentMethod: order.paymentMethodType ?? 'UNKNOWN',
          })

          await PaymentApprovalHistory.create({
            approvalId: approval.id,
            status: PaymentApprovalStatus.PENDING,
          })
        } catch (error: unknown) {
          const parsedError = toError(error) as Error & { code?: string }
          if (parsedError.code === '23505') {
            paymentLogger.info(
              { orderId: order.id },
              'PaymentApproval already exists due to concurrent creation (handled sync)'
            )
          } else {
            throw error
          }
        }
      }
    }
  }
}
