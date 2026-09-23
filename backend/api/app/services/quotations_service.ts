import { inject } from '@adonisjs/core'
import db from '@adonisjs/lucid/services/db'
import logger from '@adonisjs/core/services/logger'
import CustomerOrder from '#models/customer_order'
import CustomerOrderItem from '#models/customer_order_item'
import OrderStatusHistory from '#models/order_status_history'
import CustomerCoupon from '#models/customer_coupon'
import Coupon from '#models/coupon'
import Variation from '#models/variation'
import CustomerProductDiscount from '#models/customer_product_discount'
import PaymentApproval from '#models/payment_approval'
import PaymentApprovalHistory from '#models/payment_approval_history'
import StocksService from '#services/stocks_service'
import User from '#models/user'
import Address from '#models/address'
import PsgcCityMunicipality from '#models/psgc_city_municipality'
import { toError } from '#helpers/to_error'
import {
  CustomerOrderStatus,
  CustomerProductDiscountStatus,
  CouponType,
  PaymentApprovalStatus,
  PaymentApprovalType,
  UserType,
  FileResourceType,
  FileType,
  PaymentChannel,
  PaymentDestination,
} from '@pentacore/models'
import { FilesService } from '#services/files_service'
import {
  QuotationCreateRequest,
  QuotationUpdateRequest,
  SubmitPaymentProofRequest,
} from '@pentacore/validators'
import { DateTime } from 'luxon'
import AuditService from '#services/audit_service'
import type { HttpContext } from '@adonisjs/core/http'
import { resolvePaymentMethodFromChannel } from '#helpers/resolve_payment_method'
import puppeteer from 'puppeteer'
import drive from '@adonisjs/drive/services/main'
import { buffer as streamToBuffer } from 'node:stream/consumers'
import { generateQuotationHtml } from '#templates/quotation_template'
import { generateDeliveryReceiptHtml } from '#templates/delivery_receipt_template'
import ReleaseForm from '#models/release_form'
import { resolveBrandLogoDataUri } from '#helpers/brand_logo_resolver'

@inject()
export class QuotationsService {
  constructor(
    protected stocks: StocksService,
    protected audit: AuditService,
    protected filesService: FilesService
  ) {}

  async store(request: QuotationCreateRequest, actor?: User, ctx?: HttpContext) {
    let trx
    try {
      logger.info('QuotationsService store called', {
        customerId: request.customerId,
        itemsCount: request.items.length,
      })

      const userId = request.customerId
      trx = await db.transaction()

      const variationIds = request.items.map((i) => i.variationId)
      const variations = await Variation.query({ client: trx })
        .whereIn('id', variationIds)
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
      let totalItemDiscounts = 0
      const orderItemsData = request.items.map((item) => {
        const variation = variations.find((v) => v.id === item.variationId)
        if (!variation) throw new Error(`Variation ${item.variationId} not found`)

        const customerDiscount = customerDiscountsMap.get(item.variationId) ?? null
        const standardPrice = this.resolveVariationUnitPrice(variation, request.warehouseId, null)

        let baseUnitPrice: number
        let discountPerUnit = 0

        if (item.customPrice !== undefined && item.customPrice !== null) {
          baseUnitPrice = Number(item.customPrice)
          if (
            item.discountPrice !== undefined &&
            item.discountPrice !== null &&
            item.discountPrice > 0
          ) {
            discountPerUnit = Number(item.discountPrice)
          }
        } else if (
          customerDiscount &&
          (customerDiscount.status === CustomerProductDiscountStatus.APPROVED ||
            customerDiscount.status === CustomerProductDiscountStatus.PENDING_ADJUSTMENT) &&
          customerDiscount.price !== null &&
          customerDiscount.price !== undefined
        ) {
          const discountedPrice = Number(customerDiscount.price)
          baseUnitPrice = standardPrice
          discountPerUnit = Math.max(0, standardPrice - discountedPrice)
        } else {
          baseUnitPrice = standardPrice
          if (
            item.discountPrice !== undefined &&
            item.discountPrice !== null &&
            item.discountPrice > 0
          ) {
            discountPerUnit = Number(item.discountPrice)
          }
        }

        const itemSubtotal = baseUnitPrice * item.quantity
        const itemDiscountTotal = discountPerUnit * item.quantity
        const itemTotalAmount = Math.max(0, itemSubtotal - itemDiscountTotal)

        subtotal += itemSubtotal
        totalItemDiscounts += itemDiscountTotal

        return {
          variationId: item.variationId,
          quantity: item.quantity,
          unitPrice: baseUnitPrice.toFixed(2),
          subtotal: itemSubtotal.toFixed(2),
          discountTotal: itemDiscountTotal.toFixed(2),
          totalAmount: itemTotalAmount.toFixed(2),
          supply: item.supply,
          releasedQuantity: 0,
        }
      })

      let couponDiscount = 0
      let couponCode: string | null = null
      let customerCouponId: number | null = null

      if (request.couponId) {
        const coupon = await Coupon.query({ client: trx })
          .where('id', request.couponId)
          .preload('percentageCoupon')
          .preload('valueCoupon')
          .firstOrFail()

        couponCode = coupon.code

        const minPurchase = Number.parseFloat(coupon.minimumPurchaseAmount) || 0
        if (subtotal >= minPurchase) {
          if (coupon.couponType === CouponType.PERCENTAGE && coupon.percentageCoupon) {
            const rawPercentage = Number.parseFloat(coupon.percentageCoupon.percentage) || 0
            const percentage =
              rawPercentage > 0 && rawPercentage <= 1 ? rawPercentage * 100 : rawPercentage
            couponDiscount = subtotal * (percentage / 100)
          } else if (coupon.couponType === CouponType.VALUE && coupon.valueCoupon) {
            couponDiscount = Number.parseFloat(coupon.valueCoupon.value) || 0
          }

          if (coupon.maximumDiscount) {
            const maxDiscount = Number.parseFloat(coupon.maximumDiscount)
            if (couponDiscount > maxDiscount) {
              couponDiscount = maxDiscount
            }
          }

          if (couponDiscount > subtotal) {
            couponDiscount = subtotal
          }
        } else {
          logger.warn('Subtotal does not meet minimum purchase for coupon', {
            subtotal,
            minPurchase,
            couponCode: coupon.code,
          })
        }

        const customerCoupon = await CustomerCoupon.create(
          {
            customerId: userId,
            couponId: coupon.id,
            isActive: false,
            expiresAt: DateTime.now(),
            discountAmount: couponDiscount.toFixed(2),
          },
          { client: trx }
        )

        customerCouponId = customerCoupon.id
      }

      let discountTotal = totalItemDiscounts + couponDiscount

      // If additional coupon discount exists, distribute it across items
      if (couponDiscount > 0 && subtotal > 0) {
        let distributedCoupon = 0
        orderItemsData.forEach((item, index) => {
          const itemSubtotalNum = Number.parseFloat(item.subtotal)
          let addlDiscount: number
          if (index === orderItemsData.length - 1) {
            addlDiscount = Math.max(
              0,
              Number.parseFloat((couponDiscount - distributedCoupon).toFixed(2))
            )
          } else {
            addlDiscount = Number.parseFloat(
              ((itemSubtotalNum / subtotal) * couponDiscount).toFixed(2)
            )
            distributedCoupon += addlDiscount
          }
          const prevDiscount = Number.parseFloat(item.discountTotal)
          const newDiscount = prevDiscount + addlDiscount
          item.discountTotal = newDiscount.toFixed(2)
          item.totalAmount = Math.max(0, itemSubtotalNum - newDiscount).toFixed(2)
        })
      }

      let shippingCityCode: string | null = request.cityMunicipalityCode || request.cityCode || null
      if (!shippingCityCode && request.cityMunicipality) {
        const cityMatch = await PsgcCityMunicipality.query({ client: trx })
          .whereRaw('LOWER(name) = ?', [request.cityMunicipality.trim().toLowerCase()])
          .first()
        shippingCityCode = cityMatch?.code || null
      }

      const deliveryCharge = request.deliveryCharge ?? 0
      const includeVat = request.vat ?? true
      const VAT_RATE = includeVat ? 0.12 : 0
      const taxableAmount = subtotal - discountTotal
      const vatAmount = Number((taxableAmount * VAT_RATE).toFixed(2))
      const totalAmount = Number((taxableAmount + vatAmount + deliveryCharge).toFixed(2))
      const order = await CustomerOrder.create(
        {
          userId: userId,
          agentId: actor?.id ?? null,
          warehouseId: request.warehouseId,
          shippingAddress: request.shippingAddress,
          billingAddress: request.billingAddress,
          shippingCityCode,
          shippingAddressId: request.shippingAddressId ?? null,
          customerEmail: request.customerEmail,
          customerPhone: request.customerPhone,
          shippingMethod: request.shippingMethod,
          subtotal: subtotal.toFixed(2),
          discountTotal: discountTotal.toFixed(2),
          vatAmount: vatAmount.toFixed(2),
          totalAmount: totalAmount.toFixed(2),
          customerCouponId,
          couponCode,
          shippingAmount: (request.deliveryCharge ?? 0).toFixed(2),
        },
        { client: trx }
      )

      if (customerCouponId) {
        await CustomerCoupon.query({ client: trx })
          .where('id', customerCouponId)
          .update({ orderId: order.id })
      }

      await order.useTransaction(trx).related('items').createMany(orderItemsData)

      await OrderStatusHistory.create(
        {
          orderId: order.id,
          status: CustomerOrderStatus.PENDING_PAYMENT,
        },
        { client: trx }
      )

      const user = await User.query({ client: trx })
        .where('id', userId)
        .preload('customerProfile', (q) => q.preload('shippingAddress'))
        .first()

      if (
        user &&
        user.userType === UserType.GUEST_CUSTOMER &&
        request.addressLine &&
        request.cityMunicipality
      ) {
        let shouldUpdate = true
        if (user.customerProfile?.shippingAddress) {
          const addr = user.customerProfile.shippingAddress
          if (
            addr.addressLine === request.addressLine &&
            addr.barangay === (request.barangay || '') &&
            addr.cityMunicipality === request.cityMunicipality &&
            addr.province === request.province
          ) {
            shouldUpdate = false
          }
        }

        if (shouldUpdate && user.customerProfile) {
          const newAddress = await Address.create(
            {
              userId: user.id,
              addressLine: request.addressLine,
              barangay: request.barangay || '',
              barangayCode: request.barangayCode || null,
              cityMunicipality: request.cityMunicipality,
              cityMunicipalityCode: shippingCityCode,
              province: request.province || '',
              provinceCode: request.provinceCode || null,
              countryId: 1, // Default PH mapping
              street: '',
              postalCode: request.postalCode || '0000',
            },
            { client: trx }
          )

          user.customerProfile.defaultShippingAddressId = newAddress.id
          user.customerProfile.defaultBillingAddressId = newAddress.id
          await user.customerProfile.save()

          if (!order.shippingAddressId) {
            order.shippingAddressId = newAddress.id
            await order.save()
          }
        }

        if (request.socials && request.socials.length > 0) {
          await user.useTransaction(trx).related('customerSocials').query().delete()
          await user.related('customerSocials').createMany(request.socials)
        }
      }

      await trx.commit()
      logger.info('Quotation created successfully', { orderId: order.id })

      await order.refresh()
      await order.load('statusHistory')
      await order.load('items')

      if (actor) {
        await this.audit.log(actor, {
          event: 'quotation.created',
          auditableType: 'CustomerOrder',
          auditableId: order.id,
          newValues: order.toJSON(),
          ctx,
        })
      }

      this.downloadQuotationPdf(order.id).catch((err) => {
        logger.error('Failed to pre-generate PDF for quotation %s: %o', order.id, err)
      })

      return order
    } catch (error: unknown) {
      const parsedError = toError(error)

      if (typeof trx !== 'undefined') await trx.rollback()
      logger.error('Error in QuotationsService.store', {
        message: parsedError.message,
        stack: parsedError.stack,
        request,
      })
      throw error
    }
  }

  private isPdfBuffer(value: Buffer): boolean {
    if (!value.length) return false
    return value.subarray(0, 4).toString('utf8') === '%PDF'
  }

  async downloadQuotationPdf(
    orderId: string
  ): Promise<{ pdfBuffer: Buffer; quotationName: string }> {
    logger.info('Processing download request for quotation ID: %s', orderId)

    const order = await CustomerOrder.query()
      .where('id', orderId)
      .preload('customer', (q) => {
        q.preload('customerProfile')
      })
      .preload('items', (q) => {
        q.preload('variation', (v) => {
          v.preload('product', (pq) => pq.preload('category'))
        })
      })
      .preload('statusHistory')
      // NOTE: adjust the relation name below if your CustomerOrder model
      // exposes the agentId belongsTo relation under a different name
      // (e.g. 'salesAgent') than 'agent'.
      .preload('agent')
      .firstOrFail()

    const quotationName = order.trackingId || `quotation-${orderId}`

    const existingPdf = await this.filesService.findForResource(
      FileResourceType.CUSTOMER_ORDER,
      orderId,
      FileType.PDF
    )
    if (existingPdf) {
      try {
        const exists = await drive.use(existingPdf.disk as any).exists(existingPdf.getPathOnDisk())
        if (exists) {
          logger.info('Serving existing PDF from storage for quotation ID: %s', orderId)
          const pdfStream = await drive
            .use(existingPdf.disk as any)
            .getStream(existingPdf.getPathOnDisk())
          const pdfBuffer = Buffer.from(await streamToBuffer(pdfStream))
          if (this.isPdfBuffer(pdfBuffer)) {
            return { pdfBuffer, quotationName }
          }
          logger.warn('Stored PDF is invalid/corrupt for quotation ID: %s. Regenerating.', orderId)
        } else {
          logger.warn(
            'PDF path exists in DB but file not found on disk for quotation ID: %s',
            orderId
          )
        }
      } catch (err) {
        logger.error('Error reading PDF from storage for quotation ID: %s', orderId, err)
      }
    }

    logger.info('Generating new PDF for quotation ID: %s', orderId)
    const pdfBuffer = await this.generateQuotationBuffer(order)

    try {
      const fileName = `quotations/pdfs/${quotationName}_${DateTime.now().toMillis()}.pdf`
      await this.filesService.uploadBuffer(pdfBuffer, fileName, {
        resourceType: FileResourceType.CUSTOMER_ORDER,
        resourceId: orderId,
        fileType: FileType.PDF,
      })
      logger.info('Saved generated PDF to storage: %s', fileName)
    } catch (err) {
      logger.error('Failed to save generated PDF to storage for quotation ID: %s', orderId, err)
    }

    return { pdfBuffer, quotationName }
  }

  private async resolveSalesManagerName(order: CustomerOrder): Promise<string | undefined> {
    const preloadedAgent = (order as any).agent as User | undefined
    if (preloadedAgent) {
      return `${preloadedAgent.firstName} ${preloadedAgent.lastName}`.trim()
    }

    if (order.agentId) {
      const agent = await User.find(order.agentId)
      if (agent) {
        return `${agent.firstName} ${agent.lastName}`.trim()
      }
    }

    try {
      const auditLog = await db
        .from('audit_logs')
        .where('event', 'quotation.created')
        .where('auditable_type', 'CustomerOrder')
        .where('auditable_id', order.id)
        .first()

      if (auditLog?.actor_id) {
        const salesManagerUser = await User.find(auditLog.actor_id)
        if (salesManagerUser) {
          return `${salesManagerUser.firstName} ${salesManagerUser.lastName}`.trim()
        }
      }
    } catch {}

    return undefined
  }

  private async resolveIsNewCustomer(order: CustomerOrder): Promise<boolean> {
    if (!order.userId) return false

    const priorOrder = await CustomerOrder.query()
      .where('userId', order.userId)
      .whereNot('id', order.id)
      .andWhere('createdAt', '<', order.createdAt!.toSQL()!)
      .first()

    return !priorOrder
  }

  private async generateQuotationBuffer(order: CustomerOrder): Promise<Buffer> {
    const salesManagerName = await this.resolveSalesManagerName(order)
    const isNewCustomer = await this.resolveIsNewCustomer(order)
    const logoDataUri = await resolveBrandLogoDataUri()
    const htmlContent = generateQuotationHtml(order, salesManagerName, isNewCustomer, logoDataUri)

    const launchOptions: Parameters<typeof puppeteer.launch>[0] = {
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
    }
    if (process.env.PUPPETEER_EXECUTABLE_PATH) {
      launchOptions.executablePath = process.env.PUPPETEER_EXECUTABLE_PATH
    } else {
      launchOptions.channel = 'chrome'
    }

    const browser = await puppeteer.launch(launchOptions)

    try {
      const page = await browser.newPage()
      await page.setContent(htmlContent, { waitUntil: 'domcontentloaded' })

      const pdfBuffer = await page.pdf({
        format: 'A4',
        landscape: false,
        printBackground: true,
      })

      logger.info('Successfully generated PDF buffer for quotation ID: %s', order.id)
      return Buffer.from(pdfBuffer)
    } finally {
      await browser.close()
    }
  }

  async downloadDeliveryReceiptPdf(
    orderId: string
  ): Promise<{ pdfBuffer: Buffer; invoiceName: string }> {
    logger.info('Processing sales invoice download request for quotation/order ID: %s', orderId)

    const release = await ReleaseForm.query()
      .where('order_id', orderId)
      .preload('checker', (cq) => cq.preload('roles'))
      .preload('releaser', (rq) => rq.preload('roles'))
      .preload('customerOrder', (q) => {
        q.preload('customer', (cq) => cq.preload('customerProfile'))
      })
      .preload('items', (q) =>
        q.preload('orderItem', (oiq) =>
          oiq.preload('variation', (v) => v.preload('product', (pq) => pq.preload('category')))
        )
      )
      .orderBy('created_at', 'desc')
      .firstOrFail()

    const invoiceName = `${release.customerOrder.trackingId || `invoice-${orderId}`}-invoice`
    const pdfBuffer = await this.generateDeliveryReceiptBuffer(release)

    return { pdfBuffer, invoiceName }
  }

  private async generateDeliveryReceiptBuffer(
    release: ReleaseForm
  ): Promise<Buffer<ArrayBufferLike>> {
    const checkByName = release?.checker
      ? `${release.checker.firstName} ${release.checker.lastName}`.trim().toUpperCase()
      : undefined
    const preparedByName = release?.releaser
      ? `${release.releaser.firstName} ${release.releaser.lastName}`.trim().toUpperCase()
      : undefined

    let salesManagerName: string | undefined
    try {
      const auditLog = await db
        .from('audit_logs')
        .where('event', 'quotation.created')
        .where('auditable_type', 'CustomerOrder')
        .where('auditable_id', release.customerOrder.id)
        .first()

      if (auditLog?.actor_id) {
        const salesManagerUser = await User.find(auditLog.actor_id)
        if (salesManagerUser) {
          salesManagerName = `${salesManagerUser.firstName} ${salesManagerUser.lastName}`.trim()
        }
      }
    } catch {
      // Ignore if audit log lookup fails, falls back to ONLINE ORDER
    }

    const logoDataUri = await resolveBrandLogoDataUri()
    const htmlContent = generateDeliveryReceiptHtml(
      release,
      preparedByName,
      checkByName,
      salesManagerName,
      undefined,
      undefined,
      logoDataUri
    )

    const launchOptions: Parameters<typeof puppeteer.launch>[0] = {
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
    }
    if (process.env.PUPPETEER_EXECUTABLE_PATH) {
      launchOptions.executablePath = process.env.PUPPETEER_EXECUTABLE_PATH
    } else {
      launchOptions.channel = 'chrome'
    }

    const browser = await puppeteer.launch(launchOptions)

    try {
      const page = await browser.newPage()
      await page.setContent(htmlContent, { waitUntil: 'domcontentloaded' })

      const pdfBuffer = await page.pdf({
        width: '210mm',
        height: '297mm',
        landscape: false,
        printBackground: true,
      })

      logger.info(
        'Successfully generated delivery receipt PDF buffer for order ID: %s',
        release.customerOrder.id
      )
      return Buffer.from(pdfBuffer)
    } finally {
      await browser.close()
    }
  }

  async update(id: string, request: QuotationUpdateRequest, actor?: User, ctx?: HttpContext) {
    logger.info('QuotationsService update called', { id })

    const order = await CustomerOrder.query()
      .where('id', id)
      .preload('statusHistory', (q) => q.orderBy('created_at', 'desc'))
      .firstOrFail()

    const oldValues = order.toJSON()

    const currentStatus = order.status
    if (currentStatus !== CustomerOrderStatus.PENDING_PAYMENT) {
      throw new Error(
        `Cannot update quotation ${id}: status is ${currentStatus}, expected ${CustomerOrderStatus.PENDING_PAYMENT}`
      )
    }

    if (request.shippingAddress !== undefined) order.shippingAddress = request.shippingAddress
    if (request.billingAddress !== undefined) order.billingAddress = request.billingAddress
    if (request.customerEmail !== undefined) order.customerEmail = request.customerEmail
    if (request.customerPhone !== undefined) order.customerPhone = request.customerPhone
    if (request.shippingMethod !== undefined) order.shippingMethod = request.shippingMethod

    await order.save()
    logger.info('Quotation updated successfully', { orderId: order.id })

    if (actor) {
      await this.audit.log(actor, {
        event: 'quotation.updated',
        auditableType: 'CustomerOrder',
        auditableId: order.id,
        oldValues,
        newValues: order.toJSON(),
        ctx,
      })
    }

    return order
  }

  async destroy(id: string, actor?: User, ctx?: HttpContext) {
    logger.info('QuotationsService destroy called', { id })

    const order = await CustomerOrder.query()
      .where('id', id)
      .preload('statusHistory', (q) => q.orderBy('created_at', 'desc'))
      .firstOrFail()

    const oldValues = order.toJSON()

    const currentStatus = order.status
    if (currentStatus !== CustomerOrderStatus.PENDING_PAYMENT) {
      throw new Error(
        `Cannot delete quotation ${id}: status is ${currentStatus}, expected ${CustomerOrderStatus.PENDING_PAYMENT}`
      )
    }

    if (order.customerCouponId) {
      await CustomerCoupon.query().where('id', order.customerCouponId).delete()
    }

    await CustomerOrderItem.query().where('order_id', id).delete()
    await OrderStatusHistory.query().where('order_id', id).delete()
    await order.delete()

    logger.info('Quotation deleted successfully', { orderId: id })

    if (actor) {
      await this.audit.log(actor, {
        event: 'quotation.deleted',
        auditableType: 'CustomerOrder',
        auditableId: order.id,
        oldValues,
        ctx,
      })
    }
  }

  async submitPaymentProof(id: string, actor?: User, payload?: SubmitPaymentProofRequest) {
    logger.info('QuotationsService submitPaymentProof called', { id, payload })
    const trx = await db.transaction()

    try {
      const order = await CustomerOrder.query({ client: trx })
        .where('id', id)
        .preload('statusHistory', (q) => q.orderBy('created_at', 'desc'))
        .firstOrFail()

      const currentStatus = order.status
      if (
        currentStatus !== CustomerOrderStatus.PENDING_PAYMENT &&
        currentStatus !== CustomerOrderStatus.PENDING &&
        currentStatus !== CustomerOrderStatus.PAYMENT_RESUBMISSION
      ) {
        throw new Error(
          `Cannot submit payment proof for quotation ${id}: status is ${currentStatus}`
        )
      }

      const existingApproval = await PaymentApproval.query({ client: trx })
        .where('targetId', id)
        .first()

      let approval: PaymentApproval
      if (existingApproval) {
        if (existingApproval.status === PaymentApprovalStatus.PENDING) {
          throw new Error(`A payment approval request is already pending for quotation ${id}`)
        }
        if (existingApproval.status === PaymentApprovalStatus.APPROVED) {
          throw new Error(`Payment has already been approved for quotation ${id}`)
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
            targetType: PaymentApprovalType.QUOTATION_PAYMENT,
            targetId: order.id,
            status: PaymentApprovalStatus.PENDING,
            channel,
            destination,
            requestedByUserId: order.userId ?? actor?.id ?? null,
            source: 'quotation',
            amount: Number(order.totalAmount),
            paymentMethod: derivedMethod,
          },
          { client: trx }
        )

        order.paymentMethodType = derivedMethod
        await order.useTransaction(trx).save()
      }

      const proofFile = await this.filesService.findForResource(
        FileResourceType.CUSTOMER_ORDER,
        id,
        FileType.PAYMENT_RECEIPT
      )
      const proofUrl = proofFile ? await this.filesService.getUrl(proofFile) : null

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
    return Number(variation.srp ?? variation.price ?? 0)
  }
}
