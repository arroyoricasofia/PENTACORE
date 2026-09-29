import { Exception } from '@adonisjs/core/exceptions'
import { DateTime } from 'luxon'
import {
  type PurchaseRequisitionIndexRequest,
  type PurchaseRequisitionCreateRequest,
  type PurchaseRequisitionUpdateRequest,
} from '@pentacore/validators'
import { PurchaseRequisitionStatus, FileResourceType, FileType } from '@pentacore/models'
import PurchaseRequisition from '#models/purchase_requisition'
import Variation from '#models/variation'
import SupplierStock from '#models/supplier_stock'
import db from '@adonisjs/lucid/services/db'
import logger from '@adonisjs/core/services/logger'
import { FilesService } from '#services/files_service'
import puppeteer from 'puppeteer'
import { generatePurchaseRequisitionHtml } from '#templates/purchase_requisition_template'
import { generatePurchaseTransactionReceiptHtml } from '#templates/purchase_transaction_receipt_template'
import { resolveBrandLogoDataUri } from '#helpers/brand_logo_resolver'
import File from '#models/file'
import drive from '@adonisjs/drive/services/main'
import { buffer as streamToBuffer } from 'node:stream/consumers'
import AuditService from '#services/audit_service'
import type User from '#models/user'
import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import SupplierStockService from '#services/supplier_stock_service'

@inject()
export default class PurchaseRequisitionsService {
  constructor(
    protected audit: AuditService,
    protected filesService: FilesService,
    protected supplierStockService: SupplierStockService
  ) {}
  async index(request: PurchaseRequisitionIndexRequest) {
    const startedAt = Date.now()
    logger.info('Purchase requisitions index requested', {
      ...request,
      hasWarehouseFilter: Boolean(request.warehouseId),
      hasStatusFilter: Boolean(request.status),
      hasSearchQuery: Boolean(request.query),
    })

    const query = PurchaseRequisition.query()
      .preload('creator')
      .preload('warehouse')
      .preload('supplier')
      .preload('purchaseOrder', (poQuery) => {
        poQuery.preload('supplier')
      })
      .orderByRaw(
        `CASE
          WHEN purchase_requisitions.status = 'pending' THEN 0
          WHEN purchase_requisitions.status = 'ordered' AND COALESCE((
            SELECT po.paid
            FROM purchase_orders po
            WHERE po.purchase_requisition_id = purchase_requisitions.id
            LIMIT 1
          ), false) = false THEN 1
          WHEN purchase_requisitions.status = 'ordered' THEN 2
          WHEN purchase_requisitions.status = 'received' AND COALESCE((
            SELECT po.paid
            FROM purchase_orders po
            WHERE po.purchase_requisition_id = purchase_requisitions.id
            LIMIT 1
          ), false) = false THEN 3
          WHEN purchase_requisitions.status = 'received' THEN 4
          WHEN purchase_requisitions.status = 'completed' THEN 5
          ELSE 6
        END ASC`
      )
      .orderBy('createdAt', 'desc')

    if (request.warehouseId) {
      logger.info('Applying warehouse filter for purchase requisitions index', {
        warehouseId: request.warehouseId,
      })
      query.where('warehouseId', request.warehouseId)
    }

    if (request.status) {
      logger.info('Applying status filter for purchase requisitions index', {
        status: request.status,
      })
      query.where('status', request.status)
    }

    if (request.paymentStatus && request.paymentStatus !== 'all') {
      logger.info('Applying payment status filter for purchase requisitions index', {
        paymentStatus: request.paymentStatus,
      })
      if (request.paymentStatus === 'paid') {
        query.whereHas('purchaseOrder', (poQuery) => {
          poQuery.where('paid', true)
        })
      } else if (request.paymentStatus === 'unpaid') {
        query
          .where('status', '!=', PurchaseRequisitionStatus.CANCELLED)
          .whereDoesntHave('purchaseOrder', (poQuery) => {
            poQuery.where('paid', true)
          })
      }
    }

    if (request.query) {
      const search = `%${request.query}%`
      logger.info('Applying text search for purchase requisitions index', {
        query: request.query,
      })
      query.where((builder) => {
        builder.whereILike('name', search).orWhereILike('note', search)
      })
    }

    const paginated = await query.paginate(request.page, request.pageSize)

    // Calculate pending count for filter badge (respecting warehouse and search, but ignoring status)
    const pendingQuery = PurchaseRequisition.query()
    if (request.warehouseId) pendingQuery.where('warehouseId', request.warehouseId)
    if (request.query) {
      const search = `%${request.query}%`
      pendingQuery.where((builder) => {
        builder.whereILike('name', search).orWhereILike('note', search)
      })
    }

    const pendingCountResult = await pendingQuery
      .where('status', PurchaseRequisitionStatus.PENDING)
      .count('* as total')

    const pendingCount = Number(pendingCountResult[0].$extras.total)

    logger.info('Purchase requisitions index completed', {
      page: paginated.currentPage,
      pageSize: paginated.perPage,
      total: paginated.total,
      resultCount: paginated.all().length,
      pendingCount,
      durationMs: Date.now() - startedAt,
    })

    return {
      paginated,
      pendingCount,
    }
  }

  async show(id: string) {
    const startedAt = Date.now()
    logger.info('Purchase requisition show requested', { id })

    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)

    const query = PurchaseRequisition.query()
    if (isUuid) {
      query.where('id', id)
    } else {
      query.where((q) => {
        q.where('name', id)
        const prNumMatch = id.match(/^PR-0*(\d+)$/i)
        if (prNumMatch) {
          q.orWhere('pr_number', Number.parseInt(prNumMatch[1], 10))
        }
        const poNumMatch = id.match(/^PO-0*(\d+)$/i)
        if (poNumMatch) {
          const poNum = Number.parseInt(poNumMatch[1], 10)
          q.orWhereIn('id', (sub) => {
            sub.from('purchase_orders').select('purchase_requisition_id').where('id', poNum)
          })
        } else if (/^\d+$/.test(id)) {
          const num = Number.parseInt(id, 10)
          q.orWhere('pr_number', num).orWhereIn('id', (sub) => {
            sub.from('purchase_orders').select('purchase_requisition_id').where('id', num)
          })
        }
      })
    }

    const requisition = await query
      .preload('items', (itemsQuery) => {
        itemsQuery.preload('variation', (variationQuery) => {
          variationQuery.preload('product', (productQuery) => {
            productQuery.preload('category')
          })
        })
      })
      .preload('creator')
      .preload('warehouse')
      .preload('supplier')
      .preload('purchaseOrder', (poQuery) => {
        poQuery.preload('supplier')
        poQuery.preload('inventoryOrder', (ioQuery) => {
          ioQuery.preload('items')
          ioQuery.preload('creator')
          ioQuery.preload('verifier')
          ioQuery.preload('staff')
          ioQuery.preload('attachments')
          ioQuery.preload('discrepancyReports', (drQuery) => {
            drQuery.preload('items')
            drQuery.preload('attachments')
          })
        })
      })
      .firstOrFail()

    logger.info('Purchase requisition show completed', {
      id,
      status: requisition.status,
      itemCount: requisition.items.length,
      hasPurchaseOrder: !!requisition.purchaseOrder,
      durationMs: Date.now() - startedAt,
    })

    if (requisition.purchaseOrder?.inventoryOrder?.attachments) {
      await Promise.all(
        requisition.purchaseOrder.inventoryOrder.attachments.map(async (att) => {
          att.url = await this.filesService.getUrl(att)
        })
      )
    }

    return requisition
  }

  async createRequisition(
    data: PurchaseRequisitionCreateRequest,
    userId: string,
    actor?: User,
    ctx?: HttpContext
  ) {
    const startedAt = Date.now()
    const generatedName = `PR-${DateTime.now().toFormat('yyyyMMdd-HHmmss')}`

    logger.info('Creating purchase requisition', {
      userId,
      warehouseId: data.warehouseId,
      itemCount: data.items.length,
      name: generatedName,
    })

    const totalAmount = data.items.reduce(
      (sum, item) => sum + item.amount * (Number(item.price) || 0),
      0
    )

    const trx = await db.transaction()
    logger.info('Purchase requisition create transaction opened', {
      userId,
      warehouseId: data.warehouseId,
    })

    try {
      // A PO line may provide the first supplier quote for a new variation.
      // The supplier service updates only price/updater on existing commitments,
      // preserving status and promised quantity from other workflows.
      if (data.supplierId) {
        for (const item of data.items) {
          const price = Number(item.price)
          if (price > 0) {
            await this.supplierStockService.upsertSupplierStockFromPo(
              item.variationId,
              data.supplierId,
              price,
              userId,
              trx
            )
          }
        }
      }

      await this.ensureItemsHaveBuyingPrices(data.items, data.supplierId ?? null, trx)

      const requisition = await PurchaseRequisition.create(
        {
          name: generatedName,
          warehouseId: data.warehouseId ?? undefined,
          supplierId: data.supplierId ?? undefined,
          type: data.type,
          expectedDeliveryDate: data.expectedDeliveryDate
            ? DateTime.fromJSDate(new Date(data.expectedDeliveryDate))
            : undefined,
          createdBy: userId,
          note: data.note ?? null,
          status: PurchaseRequisitionStatus.PENDING,
          totalAmount: totalAmount.toString(),
        },
        { client: trx }
      )
      logger.info('Purchase requisition base record created', {
        requisitionId: requisition.id,
        itemCount: data.items.length,
      })

      for (const [index, item] of data.items.entries()) {
        logger.info('Creating purchase requisition item', {
          requisitionId: requisition.id,
          index,
          variationId: item.variationId,
          amount: item.amount,
        })
        await requisition.related('items').create(
          {
            variationId: item.variationId,
            amount: item.amount,
            price: (Number(item.price) || 0).toString(),
          },
          { client: trx }
        )
      }

      await trx.commit()
      logger.info('Purchase requisition create transaction committed', {
        requisitionId: requisition.id,
      })
      logger.info('Purchase requisition created', {
        requisitionId: requisition.id,
        durationMs: Date.now() - startedAt,
      })

      // Trigger background PDF pre-generation
      this.downloadRequisition(requisition.id).catch((err) => {
        logger.error('Failed to pre-generate PDF for requisition %s', requisition.id, err)
      })

      if (actor) {
        await this.audit.log(actor, {
          event: 'purchase_requisition.created',
          auditableType: 'PurchaseRequisition',
          auditableId: requisition.id.toString(),
          newValues: requisition.toJSON(),
          ctx,
        })
      }

      return requisition
    } catch (error) {
      logger.error('Failed to create purchase requisition, rolling back', {
        userId,
        warehouseId: data.warehouseId,
        itemCount: data.items.length,
        error,
      })
      await trx.rollback()
      logger.info('Purchase requisition create transaction rolled back', {
        userId,
        durationMs: Date.now() - startedAt,
      })
      throw error
    }
  }

  private async ensureItemsHaveBuyingPrices(
    items: PurchaseRequisitionCreateRequest['items'],
    supplierId: string | null,
    trx: import('@adonisjs/lucid/types/database').TransactionClientContract
  ): Promise<void> {
    const variationIds = [...new Set(items.map((item) => item.variationId))]
    const variations = await Variation.query({ client: trx })
      .whereIn('id', variationIds)
      .select('id', 'buyingPrice')
    const variationsById = new Map(variations.map((variation) => [variation.id, variation]))

    for (const item of items) {
      const variation = variationsById.get(item.variationId)
      if (!variation || !(Number(variation.buyingPrice) > 0)) {
        throw new Exception(
          `A valid supplier buying price is required before ordering variation ID ${item.variationId}.`,
          { status: 400 }
        )
      }

      if (supplierId) {
        const supplierQuote = await SupplierStock.query({ client: trx })
          .where('variation_id', item.variationId)
          .where('supplier_id', supplierId)
          .whereNotNull('price')
          .where('price', '>', 0)
          .first()

        if (!supplierQuote) {
          throw new Exception(
            `No valid supplier price was recorded for variation ID ${item.variationId} and the selected supplier.`,
            { status: 400 }
          )
        }
      }
    }
  }

  async updateRequisition(
    id: string,
    data: PurchaseRequisitionUpdateRequest,
    actor?: User,
    ctx?: HttpContext
  ) {
    const startedAt = Date.now()
    logger.info('Updating purchase requisition', { id, itemCount: data.items.length })

    const requisition = await PurchaseRequisition.findOrFail(id)
    const oldValues = requisition.toJSON()
    logger.info('Loaded purchase requisition for update', {
      id,
      status: requisition.status,
      hasNoteInPayload: data.note !== undefined,
    })

    if (requisition.status !== PurchaseRequisitionStatus.PENDING) {
      logger.warn('Purchase requisition update rejected due to status', {
        id,
        status: requisition.status,
      })
      throw new Exception('Only pending requisitions can be updated.', { status: 400 })
    }

    const totalAmount = data.items.reduce(
      (sum, item) => sum + item.amount * (Number(item.price) || 0),
      0
    )

    const trx = await db.transaction()
    logger.info('Purchase requisition update transaction opened', {
      id,
      itemCount: data.items.length,
    })

    try {
      const targetSupplierId =
        data.supplierId !== undefined ? data.supplierId : (requisition.supplierId ?? null)
      if (targetSupplierId && actor?.id) {
        for (const item of data.items) {
          const price = Number(item.price)
          if (price > 0) {
            await this.supplierStockService.upsertSupplierStockFromPo(
              item.variationId,
              targetSupplierId,
              price,
              actor.id,
              trx
            )
          }
        }
      }

      await this.ensureItemsHaveBuyingPrices(data.items, targetSupplierId, trx)

      requisition.totalAmount = totalAmount.toString()
      if (data.warehouseId !== undefined) {
        requisition.warehouseId = data.warehouseId ?? null
      }
      if (data.supplierId !== undefined) {
        requisition.supplierId = data.supplierId ?? null
      }
      if (data.expectedPallets !== undefined) {
        requisition.pallets = data.expectedPallets ?? null
      }
      if (data.note !== undefined) {
        requisition.note = data.note ?? null
        logger.info('Purchase requisition note updated in memory', {
          id,
          noteSetToNull: data.note === null,
        })
      }
      requisition.useTransaction(trx)
      await requisition.save()
      logger.info('Purchase requisition base record saved', { id })

      // Atomic sync: delete all existing items and re-create from payload
      const deletedItemsCount = await requisition
        .useTransaction(trx)
        .related('items')
        .query()
        .delete()
      logger.info('Purchase requisition existing items deleted for resync', {
        id,
        deletedItemsCount,
      })

      for (const [index, item] of data.items.entries()) {
        logger.info('Recreating purchase requisition item', {
          id,
          index,
          variationId: item.variationId,
          amount: item.amount,
        })
        await requisition.related('items').create(
          {
            variationId: item.variationId,
            amount: item.amount,
            price: (Number(item.price) || 0).toString(),
          },
          { client: trx }
        )
      }

      await trx.commit()
      logger.info('Purchase requisition update transaction committed', { id })
      logger.info('Purchase requisition updated', {
        requisitionId: id,
        durationMs: Date.now() - startedAt,
      })

      // Invalidate and regenerate PDF on update
      const existingPdf = await this.filesService.findForResource(
        FileResourceType.PURCHASE_REQUISITION,
        id,
        FileType.PDF
      )
      if (existingPdf) {
        await this.filesService.deleteFile(existingPdf.id)
      }
      this.downloadRequisition(id).catch((err) => {
        logger.error('Failed to regenerate PDF for requisition %s', id, err)
      })

      if (actor) {
        await this.audit.log(actor, {
          event: 'purchase_requisition.updated',
          auditableType: 'PurchaseRequisition',
          auditableId: requisition.id.toString(),
          oldValues,
          newValues: requisition.toJSON(),
          ctx,
        })
      }

      return requisition
    } catch (error) {
      logger.error('Failed to update purchase requisition, rolling back', {
        id,
        itemCount: data.items.length,
        error,
      })
      await trx.rollback()
      logger.info('Purchase requisition update transaction rolled back', {
        id,
        durationMs: Date.now() - startedAt,
      })
      throw error
    }
  }

  async deleteRequisition(id: string, actor?: User, ctx?: HttpContext) {
    const startedAt = Date.now()
    logger.info('Deleting purchase requisition', { id })

    const requisition = await PurchaseRequisition.findOrFail(id)
    logger.info('Loaded purchase requisition for delete', {
      id,
      status: requisition.status,
    })

    if (requisition.status !== PurchaseRequisitionStatus.PENDING) {
      logger.warn('Purchase requisition delete rejected due to status', {
        id,
        status: requisition.status,
      })
      throw new Exception('Only pending requisitions can be cancelled.', { status: 400 })
    }

    const oldValues = requisition.toJSON()
    requisition.status = PurchaseRequisitionStatus.CANCELLED
    await requisition.save()

    logger.info('Purchase requisition cancelled', {
      id,
      durationMs: Date.now() - startedAt,
    })

    if (actor) {
      await this.audit.log(actor, {
        event: 'purchase_requisition.cancelled',
        auditableType: 'PurchaseRequisition',
        auditableId: requisition.id.toString(),
        oldValues,
        newValues: requisition.toJSON(),
        ctx,
      })
    }

    return true
  }

  private isPdfBuffer(value: Buffer): boolean {
    if (!value.length) return false
    return value.subarray(0, 4).toString('utf8') === '%PDF'
  }

  async generateReceiptPdf(requisitionId: string): Promise<void> {
    try {
      await this.downloadRequisition(requisitionId, 'receipt')
    } catch (err) {
      logger.error('Failed to pre-generate receipt PDF for requisition %s', requisitionId, err)
    }
  }

  async downloadRequisition(
    requisitionId: string,
    type?: 'requisition' | 'receipt',
    downloader?: User
  ): Promise<{ pdfBuffer: Buffer; requisitionName: string }> {
    logger.info(
      'Processing download request for purchase requisition ID: %s (type: %s)',
      requisitionId,
      type
    )

    const requisition = await PurchaseRequisition.query()
      .where('id', requisitionId)
      .preload('items', (itemsQuery) => {
        itemsQuery.preload('variation', (variationQuery) => {
          variationQuery.preload('product', (productQuery) => {
            productQuery.preload('category')
          })
        })
      })
      .preload('creator', (creatorQuery) => {
        creatorQuery.preload('roles')
      })
      .preload('creator', (cq) => cq.preload('roles'))
      .preload('warehouse')
      .preload('supplier')
      .preload('purchaseOrder', (poQuery) => {
        poQuery.preload('supplier')
        poQuery.preload('inventoryOrder', (ioQuery) => {
          ioQuery.preload('items')
          ioQuery.preload('creator', (cq) => cq.preload('roles'))
          ioQuery.preload('verifier', (vq) => vq.preload('roles'))
          ioQuery.preload('staff', (sq) => sq.preload('roles'))
          ioQuery.preload('creator', (cq) => cq.preload('roles'))
          ioQuery.preload('verifier', (vq) => vq.preload('roles'))
          ioQuery.preload('staff', (sq) => sq.preload('roles'))
          ioQuery.preload('attachments')
          ioQuery.preload('discrepancyReports', (drQuery) => {
            drQuery.preload('items')
            drQuery.preload('attachments')
          })
        })
      })
      .firstOrFail()

    const isReceipt =
      type === 'receipt' || (!type && requisition.status === PurchaseRequisitionStatus.COMPLETED)

    const inventoryOrder = requisition.purchaseOrder?.inventoryOrder

    const rawName = requisition.name
      ? requisition.name.replace(/^PO-/i, 'PR-')
      : `PR-${requisitionId}`
    const baseName = rawName
    const documentName = isReceipt ? `${baseName}_transaction_receipt` : baseName

    // 1. Check if PDF already exists in storage via FilesService
    const existingPdfs = await File.query()
      .where('resourceType', FileResourceType.PURCHASE_REQUISITION)
      .where('resourceId', requisitionId)
      .where('fileType', FileType.PDF)
      .orderBy('createdAt', 'desc')

    const matchingPdf = existingPdfs.find((f) => {
      const path = (f.key || f.originalFilename || '').toLowerCase()
      return isReceipt ? path.includes('receipt') : !path.includes('receipt')
    })

    const lastModified = Math.max(
      requisition.updatedAt ? requisition.updatedAt.toMillis() : 0,
      requisition.createdAt ? requisition.createdAt.toMillis() : 0,
      inventoryOrder?.updatedAt ? inventoryOrder.updatedAt.toMillis() : 0,
      inventoryOrder?.completedAt ? inventoryOrder.completedAt.toMillis() : 0
    )

    if (matchingPdf && matchingPdf.createdAt && matchingPdf.createdAt.toMillis() >= lastModified) {
      try {
        const exists = await drive.use(matchingPdf.disk as any).exists(matchingPdf.getPathOnDisk())
        if (exists) {
          logger.info(
            'Serving existing PDF from storage for requisition ID: %s (%s)',
            requisitionId,
            documentName
          )
          const pdfStream = await drive
            .use(matchingPdf.disk as any)
            .getStream(matchingPdf.getPathOnDisk())
          const pdfBuffer = Buffer.from(await streamToBuffer(pdfStream))

          if (this.isPdfBuffer(pdfBuffer)) {
            return { pdfBuffer, requisitionName: documentName }
          }

          logger.warn(
            'Stored PDF is invalid/corrupt for requisition ID: %s. Regenerating.',
            requisitionId
          )
        } else {
          logger.warn(
            'PDF path exists in DB but file not found on disk for requisition ID: %s',
            requisitionId
          )
        }
      } catch (err) {
        logger.error('Error reading PDF from storage for requisition ID: %s', requisitionId, err)
      }
    }

    // 2. Generate PDF if it doesn't exist or failed to load
    logger.info(
      'Generating new PDF for requisition ID: %s (isReceipt: %s)',
      requisitionId,
      isReceipt
    )
    const pdfBuffer = isReceipt
      ? await this.generateTransactionReceiptBuffer(requisition)
      : await this.generateRequisitionBuffer(requisition, downloader)

    // 3. Save to storage for future requests via FilesService
    try {
      const subfolder = isReceipt ? 'receipts' : 'pdfs'
      const suffix = isReceipt
        ? `_receipt_${DateTime.now().toMillis()}`
        : `_${DateTime.now().toMillis()}`
      const fileName = `purchase-requisitions/${subfolder}/${baseName}${suffix}.pdf`
      await this.filesService.uploadBuffer(pdfBuffer, fileName, {
        resourceType: FileResourceType.PURCHASE_REQUISITION,
        resourceId: requisitionId,
        fileType: FileType.PDF,
      })
      logger.info('Saved generated PDF to storage: %s', fileName)
    } catch (err) {
      logger.error(
        'Failed to save generated PDF to storage for requisition ID: %s',
        requisitionId,
        err
      )
    }

    return { pdfBuffer, requisitionName: documentName }
  }

  private async generateTransactionReceiptBuffer(
    requisition: PurchaseRequisition
  ): Promise<Buffer> {
    const logoDataUri = await resolveBrandLogoDataUri()
    const htmlContent = generatePurchaseTransactionReceiptHtml(requisition, logoDataUri)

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
        landscape: true,
        printBackground: true,
      })

      logger.info(
        'Successfully generated Transaction Receipt PDF buffer for requisition ID: %s',
        requisition.id
      )
      return Buffer.from(pdfBuffer)
    } finally {
      await browser.close()
    }
  }

  private async generateRequisitionBuffer(
    requisition: PurchaseRequisition,
    downloader?: User
  ): Promise<Buffer> {
    const logoDataUri = await resolveBrandLogoDataUri()
    const htmlContent = generatePurchaseRequisitionHtml(requisition, downloader, logoDataUri)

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
        landscape: true,
        printBackground: true,
      })

      logger.info('Successfully generated PDF buffer for requisition ID: %s', requisition.id)
      return Buffer.from(pdfBuffer)
    } finally {
      await browser.close()
    }
  }
}
