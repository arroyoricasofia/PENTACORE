import { inject } from '@adonisjs/core'
import { DateTime } from 'luxon'
import { Exception } from '@adonisjs/core/exceptions'
import db from '@adonisjs/lucid/services/db'
import CustomerOrder from '#models/customer_order'
import CustomerPaymentMethod from '#models/customer_payment_method'
import PaymentApproval from '#models/payment_approval'
import OrderStatusHistory from '#models/order_status_history'
import CustomerCoupon from '#models/customer_coupon'
import Coupon from '#models/coupon'
import Variation from '#models/variation'
import StocksService from '#services/stocks_service'
import FulfillmentService from '#services/fulfillment_service'
import PaymentApprovalsService from '#services/payment_approvals_service'
import { PaymentsService } from '#services/payments_service'
import { CustomerCartItemsService } from '#services/customer_cart_items_service'
import CustomerProfile from '#models/customer_profile'
import WalletTransaction from '#models/wallet_transaction'
import {
  CustomerOrderStatus,
  CouponType,
  DirectDebitChannelCode,
  EWalletChannelCode,
  PaymentApprovalStatus,
  PaymentApprovalType,
  PaymentMethodReusability,
  PaymentMethodType,
  PaymentRequestCurrency,
  OverTheCounterChannelCode,
  SupplyType,
  VirtualAccountChannelCode,
  WarehouseScope,
  WalletTransactionType,
} from '@pentacore/models'
import {
  CustomerOrderIndexRequest,
  CustomerOrderCreateRequest,
  CustomerOrderUpdateRequest,
} from '@pentacore/validators'
import logger from '@adonisjs/core/services/logger'
const paymentLogger = logger.use('payments')
import User from '#models/user'
import env from '#start/env'
import AuditService from '#services/audit_service'
import type { HttpContext } from '@adonisjs/core/http'
import { toError } from '#helpers/to_error'

@inject()
export class CustomerOrdersService {
  constructor(
    protected stocks: StocksService,
    protected fulfillment: FulfillmentService,
    protected payments: PaymentsService,
    protected cartItems: CustomerCartItemsService,
    protected audit: AuditService,
    protected paymentApprovals: PaymentApprovalsService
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
          vq.preload('product', (pq) => {
            pq.preload('thumbnail', (tq) => tq.select('id', 'url'))
            pq.preload('category')
          })
        })
      })
      .preload('paymentApprovals', (q) => q.orderBy('created_at', 'desc').limit(1))
      .preload('customer', (q) => q.preload('customerProfile'))
      .orderBy('created_at', 'desc')

    if (request.userId) {
      query.where('user_id', request.userId)
    }

    if (request.agentId) {
      if (request.agentId === 'office') {
        query.whereNull('agent_id')
      } else {
        query.where('agent_id', request.agentId)
      }

      if (!request.from && !request.to) {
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

    if (request.status) {
      query.whereIn('id', (subquery) => {
        subquery
          .select('order_id')
          .from('order_status_histories as osh1')
          .where('osh1.status', request.status!)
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

          if (!request.from && !request.to) {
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

  private resolveVariationUnitPrice(variation: Variation, warehouseId?: string | null): number {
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

        const price = this.resolveVariationUnitPrice(variation, resolvedWarehouseId)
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

              for (const item of orderItemsData) {
                const variation = variations.find((v) => v.id === item.variationId)
                if (!variation) continue

                const isProductMatch = productIds.includes(variation.productId)

                if (isProductMatch) {
                  eligibleSubtotal += Number.parseFloat(item.subtotal)
                }
              }
            } else if (hasCategoryRestrictions) {
              const categoryIds = coupon.categories.map((c) => c.id)

              for (const item of orderItemsData) {
                const variation = variations.find((v) => v.id === item.variationId)
                if (!variation || !variation.product) continue

                const isCategoryMatch = categoryIds.includes(variation.product.categoryId)

                if (isCategoryMatch) {
                  eligibleSubtotal += Number.parseFloat(item.subtotal)
                }
              }
            } else {
              // No restrictions - all items are eligible
              eligibleSubtotal = subtotal
            }

            // Validate minimum purchase amount against eligible subtotal
            const minPurchase = Number.parseFloat(coupon.minimumPurchaseAmount) || 0
            if (eligibleSubtotal >= minPurchase && eligibleSubtotal > 0) {
              if (coupon.couponType === CouponType.PERCENTAGE && coupon.percentageCoupon) {
                const percentage = Number.parseFloat(coupon.percentageCoupon.percentage) || 0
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
          discountTotal = Math.max(discountTotal, profileDiscountAmount)
        }
      }

      // 3. Create Order
      let customerEmail = data.customerEmail
      let customerPhone = data.customerPhone
      let customerDisplayName = 'Customer'
      let profile: CustomerProfile | null = null

      if (userId) {
        const user = await User.query({ client: trx }).where('id', userId).first()
        if (user) {
          customerEmail = customerEmail || user.email
          customerPhone = customerPhone || user.contactNo || undefined
          customerDisplayName =
            `${user.firstName ?? ''} ${user.lastName ?? ''}`.trim() || 'Customer'

          profile = await CustomerProfile.query({ client: trx }).where('userId', userId).first()
          if (!profile) {
            profile = await CustomerProfile.create({ userId }, { client: trx })
          }
          if (!profile.xenditCustomerId) {
            const xenditCustomer = await this.payments.createCustomer(user)
            profile.xenditCustomerId = xenditCustomer.id
            await profile.save()
          }
        }
      }

      let savedMethod: CustomerPaymentMethod | null = null
      let useSavedMethodToken = false

      if (data.customerPaymentMethodId) {
        if (!userId) {
          throw new Exception('A logged-in user is required to use a saved payment method.', {
            status: 400,
          })
        }
        savedMethod = await CustomerPaymentMethod.query({ client: trx })
          .where('id', data.customerPaymentMethodId)
          .where('userId', userId)
          .first()

        if (savedMethod && savedMethod.status === 'ACTIVE') {
          useSavedMethodToken = true
        } else {
          paymentLogger.warn(
            { customerPaymentMethodId: data.customerPaymentMethodId },
            'Saved payment method is invalid, inactive, or not found. Falling back to single-use transaction.'
          )
        }
      }

      const paymentMethodType = savedMethod
        ? (savedMethod.type as PaymentMethodType)
        : data.paymentMethodType
      const channelCode = savedMethod ? savedMethod.channelCode : (data.channelCode ?? null)

      const XENDIT_PAYMENT_TYPES = new Set([
        PaymentMethodType.EWALLET,
        PaymentMethodType.OVER_THE_COUNTER,
        PaymentMethodType.VIRTUAL_ACCOUNT,
        PaymentMethodType.DIRECT_DEBIT,
        PaymentMethodType.QR_CODE,
        PaymentMethodType.CARD,
      ])
      const isXenditOrderPayment =
        paymentMethodType !== undefined && XENDIT_PAYMENT_TYPES.has(paymentMethodType)
      const isWalletPayment = paymentMethodType === PaymentMethodType.PENTACORE_WALLET

      const VAT_RATE = 0.12
      const taxableAmount = subtotal - discountTotal
      const vatAmount = Number((taxableAmount * VAT_RATE).toFixed(2))
      const totalAmount = Number((taxableAmount + vatAmount).toFixed(2)) // + shippingAmount if any
      const createdOrder = await CustomerOrder.create(
        {
          userId,
          agentId: actor?.id ?? null,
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
          shippingAmount: '0.00',
          isDirectCheckout: data.isDirectCheckout ?? false,
          paymentMethodType: paymentMethodType ?? null,
          channelCode: channelCode ?? null,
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

      // 5. Orders start as pending payment and wait for approval.
      //    Wallet payments skip this entirely — they are auto-approved below.
      if (!isWalletPayment) {
        await OrderStatusHistory.create(
          {
            orderId: createdOrder.id,
            status: CustomerOrderStatus.PENDING_PAYMENT,
          },
          { client: trx }
        )

        // If not using Xendit, add to manual payment approval queue.
        if (!isXenditOrderPayment) {
          await PaymentApproval.create(
            {
              targetType: PaymentApprovalType.CUSTOMER_ORDER_PAYMENT,
              targetId: createdOrder.id,
              status: PaymentApprovalStatus.PENDING,
              requestedByUserId: userId ?? null,
              metadata: null,
            },
            { client: trx }
          )
        }
      }

      // 6. Reserve stock
      for (const item of orderItemsData) {
        await this.stocks.reserveStock(
          resolvedWarehouseId,
          item.variationId,
          item.quantity,
          trx,
          SupplyType.GOOD,
          true
        )
      }

      // 7. If a digital payment is requested, create Xendit payment request INSIDE
      //    the transaction so that any Xendit failure rolls back the entire order.
      //    This prevents "ghost" orders stuck in PENDING_PAYMENT with no payment link.
      if (isXenditOrderPayment) {
        logger.info('Initiating Xendit payment request inside transaction', {
          orderId: createdOrder.id,
          paymentMethodType,
          channelCode,
          isSavedMethod: Boolean(savedMethod),
        })

        const frontendUrl = (env.get('FRONTEND_URL') || 'http://localhost:4200').replace(/\/$/, '')

        let paymentMethod: Record<string, unknown> | undefined

        if (!savedMethod) {
          if (paymentMethodType === PaymentMethodType.EWALLET) {
            paymentMethod = {
              type: PaymentMethodType.EWALLET,
              reusability: PaymentMethodReusability.ONE_TIME_USE,
              ewallet: {
                channelCode: channelCode as EWalletChannelCode,
                channelProperties: {
                  successReturnUrl: `${frontendUrl}/checkout/callback?status=success&orderId=${createdOrder.id}`,
                  failureReturnUrl: `${frontendUrl}/checkout/callback?status=failure&orderId=${createdOrder.id}`,
                  cancelReturnUrl: `${frontendUrl}/checkout/callback?status=cancel&orderId=${createdOrder.id}`,
                },
              },
            }
          } else if (paymentMethodType === PaymentMethodType.OVER_THE_COUNTER) {
            paymentMethod = {
              type: PaymentMethodType.OVER_THE_COUNTER,
              reusability: PaymentMethodReusability.ONE_TIME_USE,
              overTheCounter: {
                amount: totalAmount,
                customerName: customerDisplayName,
                channelCode: channelCode as OverTheCounterChannelCode,
                channelProperties: {
                  customerName: customerDisplayName,
                },
              },
            }
          } else if (paymentMethodType === PaymentMethodType.VIRTUAL_ACCOUNT) {
            paymentMethod = {
              type: PaymentMethodType.VIRTUAL_ACCOUNT,
              reusability: PaymentMethodReusability.ONE_TIME_USE,
              virtualAccount: {
                amount: totalAmount,
                channelCode: channelCode as VirtualAccountChannelCode,
                channelProperties: {
                  customerName: customerDisplayName,
                },
              },
            }
          } else if (paymentMethodType === PaymentMethodType.DIRECT_DEBIT) {
            paymentMethod = {
              type: PaymentMethodType.DIRECT_DEBIT,
              reusability: PaymentMethodReusability.ONE_TIME_USE,
              directDebit: {
                channelCode: channelCode as DirectDebitChannelCode,
                channelProperties: {
                  successReturnUrl: `${frontendUrl}/checkout/callback?status=success&orderId=${createdOrder.id}`,
                  failureReturnUrl: `${frontendUrl}/checkout/callback?status=failure&orderId=${createdOrder.id}`,
                },
              },
            }
          } else if (paymentMethodType === PaymentMethodType.QR_CODE) {
            paymentMethod = {
              type: PaymentMethodType.QR_CODE,
              reusability: PaymentMethodReusability.ONE_TIME_USE,
              qrCode: {
                channelCode: channelCode,
              },
            }
          } else if (paymentMethodType === PaymentMethodType.CARD) {
            paymentMethod = {
              type: PaymentMethodType.CARD,
              reusability: PaymentMethodReusability.ONE_TIME_USE,
              card: {
                channelProperties: {
                  successReturnUrl: `${frontendUrl}/checkout/callback?status=success&orderId=${createdOrder.id}`,
                  failureReturnUrl: `${frontendUrl}/checkout/callback?status=failure&orderId=${createdOrder.id}`,
                },
              },
            }
          } else {
            throw new Error(`Unsupported payment method type: ${paymentMethodType}`)
          }
        }

        const xenditResult = await this.payments.createPaymentRequest({
          referenceId: createdOrder.id,
          amount: totalAmount,
          currency: PaymentRequestCurrency.PHP,
          description: `Order ${createdOrder.trackingId}`,
          metadata: {
            type: 'CUSTOMER_ORDER',
            orderId: createdOrder.id,
            userId,
            method: paymentMethodType,
          },
          ...(useSavedMethodToken && savedMethod
            ? {
                paymentMethodId: savedMethod.xenditPaymentMethodId,
              }
            : {
                paymentMethod: paymentMethod as any,
                ...(profile && profile.xenditCustomerId
                  ? { customerId: profile.xenditCustomerId }
                  : {}),
              }),
        })

        const xenditAny = xenditResult as any

        logger.info('Raw Xendit response fields for URL extraction', {
          orderId: createdOrder.id,
          hasActions: Boolean(xenditAny.actions),
          actionsCount: xenditAny.actions?.length ?? 0,
          actions: xenditAny.actions?.map((a: any) => ({
            action: a.action,
            urlType: typeof a.url,
          })),
          hasCheckoutUrl: Boolean(xenditAny.checkout_url),
          checkoutUrl: xenditAny.checkout_url ?? null,
          paymentMethodType,
        })

        const actions = xenditAny.actions ?? xenditAny.Actions ?? []
        const actionUrl: string | null =
          actions.find((a: any) => a.action === 'REDIRECT_CUSTOMER')?.url ??
          actions.find((a: any) => a.action === 'AUTH')?.url ??
          actions.find((a: any) => a.action === 'PRESENT_TO_CUSTOMER')?.url ??
          actions.find((a: any) => typeof a.url === 'string')?.url ??
          null

        const checkoutUrlRaw = xenditAny.checkoutUrl ?? xenditAny.checkout_url ?? null

        const ewalletDesktopUrl: string | null =
          xenditAny.paymentMethod?.ewallet?.channelProperties?.desktopWebCheckoutUrl ??
          xenditAny.payment_method?.ewallet?.channel_properties?.desktop_web_checkout_url ??
          null

        const otcCode =
          xenditAny.paymentMethod?.overTheCounter?.channelProperties?.paymentCode ??
          xenditAny.payment_method?.over_the_counter?.channel_properties?.payment_code ??
          null

        const vaCode =
          xenditAny.paymentMethod?.virtualAccount?.channelProperties?.virtualAccountNumber ??
          xenditAny.payment_method?.virtual_account?.channel_properties?.virtual_account_number ??
          null

        let checkoutUrl = actionUrl ?? checkoutUrlRaw ?? ewalletDesktopUrl ?? null

        if (!checkoutUrl && otcCode) {
          checkoutUrl = `CODE:${otcCode}`
        } else if (!checkoutUrl && vaCode) {
          checkoutUrl = `CODE:${vaCode}`
        }

        // Update the order with the Xendit payment ID and checkout URL (still inside trx)
        await createdOrder
          .useTransaction(trx)
          .merge({ xenditId: xenditResult.id, paymentUrl: checkoutUrl })
          .save()

        logger.info('Xendit payment request created for order', {
          orderId: createdOrder.id,
          xenditId: xenditResult.id,
          checkoutUrl,
        })
      }

      // 8. PentaCore Wallet payment — instant deduction, auto-approve, trigger fulfillment.
      if (isWalletPayment && userId) {
        logger.info('Processing E-Wallet payment', {
          orderId: createdOrder.id,
          userId,
          totalAmount,
        })

        profile = await CustomerProfile.query({ client: trx })
          .where('userId', userId)
          .forUpdate()
          .firstOrFail()

        const walletBalance = Number(profile.walletBalance)
        if (walletBalance < totalAmount) {
          throw new Exception('Insufficient wallet balance', { status: 400 })
        }

        // Deduct balance
        profile.walletBalance = walletBalance - totalAmount
        await profile.save()

        // Record the wallet transaction ledger entry
        await WalletTransaction.create(
          {
            userId,
            type: WalletTransactionType.PAYMENT,
            amount: totalAmount,
            balanceAfter: profile.walletBalance,
            referenceId: createdOrder.id,
            description: `Order ${createdOrder.trackingId} — Wallet Payment`,
          },
          { client: trx }
        )

        // Mark payment as approved
        createdOrder.isPaymentApproved = true
        createdOrder.useTransaction(trx)
        await createdOrder.save()

        // Stamp AWAITING_STOCK — fulfillment engine will promote further if stock is available
        await OrderStatusHistory.create(
          {
            orderId: createdOrder.id,
            status: CustomerOrderStatus.AWAITING_STOCK,
          },
          { client: trx }
        )

        // Trigger FIFO fulfillment allocation for each item variation
        await createdOrder.load('items')
        const allocatedVariationIds = new Set(
          createdOrder.items
            .map((item) => item.variationId)
            .filter((id): id is number => id !== null)
        )
        for (const variationId of allocatedVariationIds) {
          await this.fulfillment.processAllocations(resolvedWarehouseId, variationId, trx)
        }

        // Clear the cart for cart-based wallet orders — payment is instant so we can
        // remove the items immediately (same as what applyApproval does for Xendit/manual).
        if (!data.isDirectCheckout) {
          logger.info('Clearing cart items after wallet payment for user %s', userId)
          await this.cartItems.removeItemsByVariations(userId, data.items, trx)
        }

        logger.info('Wallet payment completed and fulfillment triggered', {
          orderId: createdOrder.id,
          deducted: totalAmount,
          newBalance: profile.walletBalance,
        })
      }

      // 9. Clear cart immediately for Xendit-based orders so the customer cannot
      //    accidentally re-order the same items while payment is pending.
      //    Cart items are *restored* automatically if the order expires or is cancelled.
      //    For wallet payments the cart is already cleared above (step 8).
      if (isXenditOrderPayment && userId && !data.isDirectCheckout) {
        logger.info(
          { orderId: createdOrder.id, userId },
          'Clearing cart immediately after Xendit order creation'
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

  async show(orderId: string, userId?: string) {
    logger.info({ orderId, userId }, 'Fetching customer order details')
    try {
      const query = CustomerOrder.query()
        .where('id', orderId)
        .preload('statusHistory', (q) => q.orderBy('created_at', 'desc'))
        .preload('warehouse', (wq) => wq.preload('address'))
        .preload('customerCoupon')
        .preload('paymentApprovals', (q) => q.orderBy('created_at', 'desc').limit(1))
        .preload('customer', (q) => q.preload('customerProfile'))
        .preload('items', (itemsQuery) => {
          itemsQuery.preload('variation', (variationQuery) => {
            variationQuery.preload('image')
            variationQuery.preload('product', (productQuery) => {
              productQuery.preload('imagesRelation')
              productQuery.preload('thumbnail')
              productQuery.preload('category')
              productQuery.preload('returnPolicy')
            })
          })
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
        await order.load('paymentApprovals', (q) => q.orderBy('created_at', 'desc').limit(1))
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
      const trxOrder = await CustomerOrder.query({ client: trx })
        .where('id', orderId)
        .preload('items')
        .preload('statusHistory')
        .firstOrFail()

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
            { orderId: trxOrder.id, status: data.status },
            { client: trx }
          )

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
            await PaymentApproval.query({ client: trx })
              .where('targetId', trxOrder.id)
              .whereIn('targetType', [
                PaymentApprovalType.CUSTOMER_ORDER_PAYMENT,
                PaymentApprovalType.QUOTATION_PAYMENT,
              ])
              .where('status', PaymentApprovalStatus.PENDING)
              .update({
                status: PaymentApprovalStatus.REJECTED,
                decisionNote: 'Cancelled automatically because the order was cancelled',
                decidedAt: DateTime.now(),
              })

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

            const unitPriceVal = this.resolveVariationUnitPrice(variation, trxOrder.warehouseId)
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

  async cancelRequest(orderId: string, userId: string, actor?: User, ctx?: HttpContext) {
    logger.info('Customer requesting cancellation for order %s', orderId)
    let oldValues: Record<string, unknown> = {}
    const order = await db.transaction(async (trx) => {
      const trxOrder = await CustomerOrder.query({ client: trx })
        .where('id', orderId)
        .preload('statusHistory', (q) => q.orderBy('created_at', 'desc'))
        .preload('items')
        .firstOrFail()

      oldValues = trxOrder.toJSON()

      if (trxOrder.userId !== userId) {
        throw new Error('You are not authorized to cancel this order.')
      }

      if (
        trxOrder.status !== CustomerOrderStatus.PENDING &&
        trxOrder.status !== CustomerOrderStatus.PENDING_PAYMENT
      ) {
        throw new Error('Only orders with PENDING or PENDING_PAYMENT status can be cancelled.')
      }

      // Reject any pending payment approvals
      await PaymentApproval.query({ client: trx })
        .where('targetId', trxOrder.id)
        .whereIn('targetType', [
          PaymentApprovalType.CUSTOMER_ORDER_PAYMENT,
          PaymentApprovalType.QUOTATION_PAYMENT,
        ])
        .where('status', PaymentApprovalStatus.PENDING)
        .update({
          status: PaymentApprovalStatus.REJECTED,
          decisionNote: 'Cancelled automatically because the order cancellation was requested',
          decidedAt: DateTime.now(),
        })

      // For unpaid orders, perform an immediate cancellation so failed/cancelled
      // payment attempts do not continue in fulfillment queues.
      if (trxOrder.status === CustomerOrderStatus.PENDING_PAYMENT && !trxOrder.isPaymentApproved) {
        await OrderStatusHistory.create(
          { orderId: trxOrder.id, status: CustomerOrderStatus.CANCELLED },
          { client: trx }
        )

        for (const item of trxOrder.items) {
          await this.stocks.unreserveStock(
            trxOrder.warehouseId!,
            item.variationId!,
            item.quantity!,
            trx,
            { allowPartial: true }
          )
        }

        await this.fulfillment.deallocateOrder(trxOrder, trx)

        if (trxOrder.customerCouponId) {
          await CustomerCoupon.query({ client: trx })
            .where('id', trxOrder.customerCouponId)
            .update({ isActive: true, orderId: null, discountAmount: null })
        }

        // Restore cart items so the customer can retry the order easily
        if (trxOrder.userId) {
          const itemsToRestore = trxOrder.items.map((i) => ({
            variationId: i.variationId!,
            quantity: i.quantity!,
          }))
          await this.cartItems.restoreItemsByVariations(trxOrder.userId, itemsToRestore, trx)
          logger.info(
            { orderId: trxOrder.id, userId: trxOrder.userId },
            'Cart items restored after PENDING_PAYMENT cancellation/expiry'
          )
        }

        return trxOrder
      }

      await OrderStatusHistory.create(
        { orderId: trxOrder.id, status: CustomerOrderStatus.CANCEL_REQUESTED },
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

  /**
   * Regenerates an OTC or VA payment code for an order that is still PENDING_PAYMENT.
   */
  async regeneratePaymentCode(orderId: string, userId: string): Promise<CustomerOrder> {
    logger.info({ orderId, userId }, 'Regenerating payment code for order')

    const order = await CustomerOrder.query()
      .where('id', orderId)
      .where('user_id', userId)
      .preload('items', (itemsQuery) => {
        itemsQuery.preload('variation', (variationQuery) => {
          variationQuery.preload('image')
          variationQuery.preload('product', (productQuery) => {
            productQuery.preload('imagesRelation')
            productQuery.preload('thumbnail')
            productQuery.preload('category')
          })
        })
      })
      .preload('statusHistory')
      .preload('warehouse')
      .preload('customerCoupon')
      .preload('paymentApprovals', (q) => q.orderBy('created_at', 'desc').limit(1))
      .preload('customer', (q) => q.preload('customerProfile'))
      .firstOrFail()

    if (order.status !== CustomerOrderStatus.PENDING_PAYMENT) {
      throw new Exception('Payment code can only be regenerated for orders awaiting payment.', {
        status: 400,
      })
    }

    const paymentMethodType = order.paymentMethodType
    const isOtcOrVa =
      paymentMethodType === PaymentMethodType.OVER_THE_COUNTER ||
      paymentMethodType === PaymentMethodType.VIRTUAL_ACCOUNT

    if (!isOtcOrVa || !order.channelCode) {
      throw new Exception(
        'Payment code regeneration is only supported for Over-the-Counter and Virtual Account orders.',
        { status: 400 }
      )
    }

    const user = await User.query().where('id', userId).firstOrFail()
    const customerDisplayName =
      `${user.firstName ?? ''} ${user.lastName ?? ''}`.trim() || 'Customer'
    const totalAmount = Number(order.totalAmount)

    let paymentMethod: Record<string, unknown>
    if (paymentMethodType === PaymentMethodType.OVER_THE_COUNTER) {
      paymentMethod = {
        type: PaymentMethodType.OVER_THE_COUNTER,
        reusability: PaymentMethodReusability.ONE_TIME_USE,
        overTheCounter: {
          amount: totalAmount,
          customerName: customerDisplayName,
          channelCode: order.channelCode as OverTheCounterChannelCode,
          channelProperties: { customerName: customerDisplayName },
        },
      }
    } else {
      paymentMethod = {
        type: PaymentMethodType.VIRTUAL_ACCOUNT,
        reusability: PaymentMethodReusability.ONE_TIME_USE,
        virtualAccount: {
          amount: totalAmount,
          channelCode: order.channelCode as VirtualAccountChannelCode,
          channelProperties: { customerName: customerDisplayName },
        },
      }
    }

    const xenditResult = await this.payments.createPaymentRequest({
      referenceId: `${order.id}-regen-${Date.now()}`,
      amount: totalAmount,
      currency: PaymentRequestCurrency.PHP,
      description: `Order ${order.trackingId} (regenerated)`,
      metadata: {
        type: 'CUSTOMER_ORDER',
        orderId: order.id,
        userId,
        method: paymentMethodType,
      },
      paymentMethod: paymentMethod as any,
    })

    const xenditAny = xenditResult as any
    const otcCode =
      xenditAny.paymentMethod?.overTheCounter?.channelProperties?.paymentCode ??
      xenditAny.payment_method?.over_the_counter?.channel_properties?.payment_code ??
      null
    const vaCode =
      xenditAny.paymentMethod?.virtualAccount?.channelProperties?.virtualAccountNumber ??
      xenditAny.payment_method?.virtual_account?.channel_properties?.virtual_account_number ??
      null

    const newCode = otcCode ?? vaCode
    if (!newCode) {
      throw new Exception('Xendit did not return a payment code for the regenerated request.', {
        status: 502,
      })
    }

    order.xenditId = xenditResult.id
    order.paymentUrl = `CODE:${newCode}`
    await order.save()

    logger.info(
      { orderId: order.id, xenditId: xenditResult.id },
      'Payment code regenerated successfully'
    )
    return order
  }

  async approveCancelRequest(orderId: string, actor?: User, ctx?: HttpContext) {
    logger.info('Employee approving cancel request for order %s', orderId)
    let oldValues: Record<string, unknown> = {}
    const order = await db.transaction(async (trx) => {
      const trxOrder = await CustomerOrder.query({ client: trx })
        .where('id', orderId)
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
      await PaymentApproval.query({ client: trx })
        .where('targetId', trxOrder.id)
        .whereIn('targetType', [
          PaymentApprovalType.CUSTOMER_ORDER_PAYMENT,
          PaymentApprovalType.QUOTATION_PAYMENT,
        ])
        .where('status', PaymentApprovalStatus.PENDING)
        .update({
          status: PaymentApprovalStatus.REJECTED,
          decisionNote: 'Cancelled automatically because the order cancellation was approved',
          decidedAt: DateTime.now(),
        })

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
      const trxOrder = await CustomerOrder.query({ client: trx })
        .where('id', orderId)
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
          await PaymentApproval.create({
            targetType: PaymentApprovalType.CUSTOMER_ORDER_PAYMENT,
            targetId: order.id,
            status: PaymentApprovalStatus.PENDING,
            requestedByUserId: order.userId ?? null,
            metadata: {
              source: 'xendit_sync',
              xenditReferenceId: xenditPayment.referenceId,
              xenditPaymentId: xenditPayment.id,
              amount: xenditPayment.amount,
              currency: xenditPayment.currency,
              paymentMethod: order.paymentMethodType ?? 'UNKNOWN',
              channel: order.channelCode ?? null,
            },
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
