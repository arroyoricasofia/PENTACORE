import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { inject } from '@adonisjs/core'
import { DateTime } from 'luxon'
import puppeteer from 'puppeteer'
import logger from '@adonisjs/core/services/logger'
import { Exception } from '@adonisjs/core/exceptions'
import {
  type StockMovementReportSummaryResponse,
  type StockMovementLedgerResponse,
  type StockMovementLedgerItem,
  type StockMovementReportTotals,
  type StockMovementTypeBreakdownItem,
  type InventoryReportTimeframePreset,
  WarehouseScope,
  StockMovementTransaction,
} from '@pentacore/models'
import { type StockMovementReportParams } from '@pentacore/validators'
import User from '#models/user'
import Warehouse from '#models/warehouse'
import BrandSetting from '#models/brand_setting'
import StockMovement from '#models/stock_movement'
import {
  generateInventoryMovementReportHtml,
  type InventoryMovementReportTemplateData,
} from '#templates/inventory_movement_report_template'

@inject()
export class InventoryMovementReportsService {
  /**
   * Normalizes reporting timeframe into start and end DateTime instances.
   */
  public resolveTimeframe(
    preset?: InventoryReportTimeframePreset | string,
    startDate?: string,
    endDate?: string
  ): { start: DateTime; end: DateTime; presetName: string } {
    const now = DateTime.now()

    if (preset === 'today') {
      return {
        start: now.startOf('day'),
        end: now.endOf('day'),
        presetName: 'today',
      }
    }

    if (preset === 'yesterday') {
      const yesterday = now.minus({ days: 1 })
      return {
        start: yesterday.startOf('day'),
        end: yesterday.endOf('day'),
        presetName: 'yesterday',
      }
    }

    if (preset === 'this_week') {
      return {
        start: now.startOf('week'),
        end: now.endOf('day'),
        presetName: 'this_week',
      }
    }

    if (preset === 'last_week') {
      const lastWeek = now.minus({ weeks: 1 })
      return {
        start: lastWeek.startOf('week'),
        end: lastWeek.endOf('week'),
        presetName: 'last_week',
      }
    }

    if (preset === 'this_month') {
      return {
        start: now.startOf('month'),
        end: now.endOf('day'),
        presetName: 'this_month',
      }
    }

    if (preset === 'last_month') {
      const lastMonth = now.minus({ months: 1 })
      return {
        start: lastMonth.startOf('month'),
        end: lastMonth.endOf('month'),
        presetName: 'last_month',
      }
    }

    if (preset === 'this_quarter') {
      return {
        start: now.startOf('quarter'),
        end: now.endOf('day'),
        presetName: 'this_quarter',
      }
    }

    if (preset === 'this_year') {
      return {
        start: now.startOf('year'),
        end: now.endOf('day'),
        presetName: 'this_year',
      }
    }

    if (preset === 'custom' || startDate || endDate) {
      const parsedStart = startDate ? DateTime.fromISO(startDate) : now.startOf('month')
      const parsedEnd = endDate ? DateTime.fromISO(endDate) : now.endOf('day')

      return {
        start: parsedStart.isValid ? parsedStart.startOf('day') : now.startOf('month'),
        end: parsedEnd.isValid ? parsedEnd.endOf('day') : now.endOf('day'),
        presetName: 'custom',
      }
    }

    return {
      start: now.startOf('month'),
      end: now.endOf('day'),
      presetName: 'this_month',
    }
  }

  /**
   * Resolves warehouse scope based on user permissions and query parameters.
   */
  public async resolveWarehouseScope(
    requestedWarehouseId: string | undefined,
    user: User
  ): Promise<{
    activeWarehouseIds: string[] | null
    warehouseId: string
    warehouseName: string
  }> {
    await user.load('warehouses')
    const allowedWarehouses = user.warehouseAccess ?? null
    const isRestricted = user.warehouseScope === WarehouseScope.SPECIFIC

    let activeWarehouseIds: string[] | null = null
    let warehouseId = requestedWarehouseId || 'all'
    let warehouseName = 'All Warehouses'

    if (warehouseId && warehouseId !== 'all') {
      if (isRestricted && allowedWarehouses) {
        if (!allowedWarehouses.includes(warehouseId)) {
          throw new Exception('Unauthorized to access requested warehouse', { status: 403 })
        }
        activeWarehouseIds = [warehouseId]
      } else {
        activeWarehouseIds = [warehouseId]
      }

      const wh = await Warehouse.find(warehouseId)
      warehouseName = wh ? wh.name : 'Selected Warehouse'
    } else {
      if (isRestricted && allowedWarehouses) {
        activeWarehouseIds = allowedWarehouses
        if (allowedWarehouses.length === 1) {
          const wh = await Warehouse.find(allowedWarehouses[0])
          warehouseName = wh ? wh.name : 'Assigned Warehouse'
          warehouseId = allowedWarehouses[0]
        } else {
          warehouseName = `Assigned Warehouses (${allowedWarehouses.length})`
        }
      } else {
        activeWarehouseIds = null
        warehouseName = 'All Warehouses'
      }
    }

    return { activeWarehouseIds, warehouseId, warehouseName }
  }

  /**
   * Builds the base Knex/Lucid query for stock movements with all filters.
   */
  private buildMovementsQuery(
    params: StockMovementReportParams,
    start: DateTime,
    end: DateTime,
    activeWarehouseIds: string[] | null
  ) {
    const query = StockMovement.query()
      .select('stock_movements.*')
      .join('variations', 'variations.id', 'stock_movements.variation_id')
      .join('products', 'products.id', 'variations.product_id')
      .join('warehouses', 'warehouses.id', 'stock_movements.warehouse_id')
      .preload('variation', (q) => {
        q.select('id', 'name', 'sku', 'product_id').preload('product', (pq) =>
          pq.select('id', 'name', 'category_id', 'sub_category_id').preload('category')
        )
      })
      .preload('warehouse', (q) => q.select('id', 'name'))
      .where('stock_movements.created_at', '>=', start.toSQL()!)
      .where('stock_movements.created_at', '<=', end.toSQL()!)
      .orderBy('stock_movements.created_at', 'desc')

    if (activeWarehouseIds && activeWarehouseIds.length > 0) {
      query.whereIn('stock_movements.warehouse_id', activeWarehouseIds)
    }

    if (params.transactionType) {
      query.where('stock_movements.transaction_type', params.transactionType)
    }

    if (params.categoryId) {
      query.where('products.category_id', params.categoryId)
    }

    if (params.subCategoryId) {
      query.where('products.sub_category_id', params.subCategoryId)
    }

    if (params.search && params.search.trim()) {
      const term = `%${params.search.trim()}%`
      query.where((b) =>
        b
          .whereILike('variations.sku', term)
          .orWhereILike('variations.name', term)
          .orWhereILike('products.name', term)
          .orWhereILike('stock_movements.reference_id', term)
      )
    }

    return query
  }

  /**
   * Fetches summary totals and transaction type breakdown for stock movements.
   */
  public async getSummary(
    params: StockMovementReportParams,
    user: User
  ): Promise<StockMovementReportSummaryResponse> {
    const { start, end, presetName } = this.resolveTimeframe(
      params.preset,
      params.startDate,
      params.endDate
    )
    const { activeWarehouseIds, warehouseId, warehouseName } = await this.resolveWarehouseScope(
      params.warehouseId,
      user
    )

    const rawQuery = StockMovement.query()
      .join('variations', 'variations.id', 'stock_movements.variation_id')
      .join('products', 'products.id', 'variations.product_id')
      .where('stock_movements.created_at', '>=', start.toSQL()!)
      .where('stock_movements.created_at', '<=', end.toSQL()!)

    if (activeWarehouseIds && activeWarehouseIds.length > 0) {
      rawQuery.whereIn('stock_movements.warehouse_id', activeWarehouseIds)
    }
    if (params.transactionType) {
      rawQuery.where('stock_movements.transaction_type', params.transactionType)
    }
    if (params.categoryId) {
      rawQuery.where('products.category_id', params.categoryId)
    }
    if (params.subCategoryId) {
      rawQuery.where('products.sub_category_id', params.subCategoryId)
    }
    if (params.search && params.search.trim()) {
      const term = `%${params.search.trim()}%`
      rawQuery.where((b) =>
        b
          .whereILike('variations.sku', term)
          .orWhereILike('variations.name', term)
          .orWhereILike('products.name', term)
          .orWhereILike('stock_movements.reference_id', term)
      )
    }

    const rows = await rawQuery.select(
      'stock_movements.transaction_type',
      'stock_movements.quantity'
    )

    let totalMovements = rows.length
    let totalInbound = 0
    let totalOutbound = 0
    let totalReturns = 0
    let totalTransfersIn = 0
    let totalTransfersOut = 0
    let totalAdjustments = 0

    const typeBreakdownMap = new Map<
      StockMovementTransaction,
      { count: number; totalQuantity: number }
    >()

    for (const type of Object.values(StockMovementTransaction)) {
      typeBreakdownMap.set(type, { count: 0, totalQuantity: 0 })
    }

    for (const r of rows) {
      const type = (r.transactionType || (r as any).transaction_type) as StockMovementTransaction
      const qty = Number(r.quantity ?? (r as any).quantity ?? 0)

      const entry = typeBreakdownMap.get(type) || { count: 0, totalQuantity: 0 }
      entry.count += 1
      entry.totalQuantity += qty
      typeBreakdownMap.set(type, entry)

      if (
        type === StockMovementTransaction.PURCHASE ||
        type === StockMovementTransaction.INVENTORY_RECEIPT
      ) {
        if (qty > 0) totalInbound += qty
      } else if (type === StockMovementTransaction.SALE) {
        totalOutbound += Math.abs(qty)
      } else if (type === StockMovementTransaction.RETURN) {
        if (qty > 0) totalReturns += qty
      } else if (type === StockMovementTransaction.TRANSFER) {
        if (qty > 0) totalTransfersIn += qty
        else totalTransfersOut += Math.abs(qty)
      } else if (type === StockMovementTransaction.ADJUSTMENT) {
        totalAdjustments += qty
      }
    }

    const netMovementDelta =
      totalInbound -
      totalOutbound +
      totalReturns +
      (totalTransfersIn - totalTransfersOut) +
      totalAdjustments

    const totals: StockMovementReportTotals = {
      totalMovements,
      totalInbound,
      totalOutbound,
      totalReturns,
      totalTransfersIn,
      totalTransfersOut,
      totalAdjustments,
      netMovementDelta,
    }

    const breakdownByType: StockMovementTypeBreakdownItem[] = Array.from(
      typeBreakdownMap.entries()
    ).map(([transactionType, data]) => ({
      transactionType,
      label: transactionType.replace(/_/g, ' '),
      count: data.count,
      totalQuantity: data.totalQuantity,
    }))

    return {
      period: {
        preset: presetName,
        startDate: start.toISO()!,
        endDate: end.toISO()!,
        generatedAt: DateTime.now().toISO()!,
      },
      warehouse: {
        id: warehouseId,
        name: warehouseName,
      },
      totals,
      breakdownByType,
    }
  }

  /**
   * Fetches paginated or unpaginated movement ledger records.
   */
  public async getMovements(
    params: StockMovementReportParams,
    user: User,
    options?: { disablePagination?: boolean }
  ): Promise<StockMovementLedgerResponse> {
    const { start, end } = this.resolveTimeframe(params.preset, params.startDate, params.endDate)
    const { activeWarehouseIds } = await this.resolveWarehouseScope(params.warehouseId, user)

    const summary = await this.getSummary(params, user)
    const query = this.buildMovementsQuery(params, start, end, activeWarehouseIds)

    let rows: StockMovement[] = []
    let total = 0
    let page = params.page || 1
    let limit = params.limit || 50
    let totalPages = 1

    if (options?.disablePagination) {
      rows = await query
      total = rows.length
      totalPages = 1
    } else {
      const paginated = await query.paginate(page, limit)
      rows = paginated.all()
      total = paginated.total
      totalPages = paginated.lastPage
    }

    const data: StockMovementLedgerItem[] = rows.map((sm) => {
      const p = sm.variation?.product
      return {
        id: sm.id,
        createdAt: sm.createdAt ? sm.createdAt.toISO()! : '',
        variationId: sm.variationId,
        sku: sm.variation?.sku || '',
        productName: p?.name || 'Unknown Product',
        variationName: sm.variation?.name || null,
        categoryName: (p as any)?.category?.name || null,
        warehouseId: sm.warehouseId,
        warehouseName: sm.warehouse?.name || 'Warehouse',
        transactionType: sm.transactionType,
        referenceType: sm.referenceType,
        referenceId: sm.referenceId,
        previousQuantity: sm.previousQuantity,
        quantity: sm.quantity,
        newQuantity: sm.newQuantity,
      }
    })

    return {
      data,
      meta: {
        total,
        page,
        limit,
        totalPages,
      },
      totals: summary.totals,
    }
  }

  /**
   * Generates a printable A4 Landscape PDF buffer for the stock movement report.
   */
  public async generatePdfReport(
    params: StockMovementReportParams,
    user: User
  ): Promise<{ pdfBuffer: Buffer; fileName: string }> {
    logger.info('Generating stock movement report PDF with params: %o', params)

    const summary = await this.getSummary(params, user)
    const ledger = await this.getMovements(params, user, { disablePagination: true })

    const actorFullName =
      `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.email || 'Pentacore Staff'
    const actorRole = (user as any).role?.name || 'Authorized Staff'

    const companyNameSetting = await BrandSetting.findBy('key', 'company_name')
    const companyName = (companyNameSetting?.value as string) || 'Pentacore'

    let logoDataUri: string | undefined
    try {
      const storeLogoSetting =
        (await BrandSetting.findBy('key', 'store_logo')) ||
        (await BrandSetting.findBy('key', 'logo')) ||
        (await BrandSetting.findBy('key', 'portal_logo'))
      const storeLogoVal = storeLogoSetting?.value as any
      const logoUrl = typeof storeLogoVal === 'string' ? storeLogoVal : storeLogoVal?.url
      if (logoUrl) {
        const cleanPath = logoUrl.startsWith('/') ? logoUrl.slice(1) : logoUrl
        const diskCandidates = [
          cleanPath,
          join(process.cwd(), cleanPath),
          join(process.cwd(), 'public', cleanPath),
          join(process.cwd(), '..', '..', cleanPath),
        ]
        const found = diskCandidates.find((c) => existsSync(c))
        if (found) {
          logoDataUri = `data:image/png;base64,${readFileSync(found).toString('base64')}`
        }
      }
    } catch (err) {
      logger.warn('Failed to resolve custom store logo for PDF: %O', err)
    }

    let transactionTypeScope = 'All Movement Types'
    if (params.transactionType) {
      transactionTypeScope = params.transactionType.replace(/_/g, ' ')
    }

    const templateData: InventoryMovementReportTemplateData = {
      companyName,
      logoDataUri,
      pageSize: 'A4 Landscape',
      period: summary.period,
      warehouse: summary.warehouse,
      transactionTypeScope,
      totals: summary.totals,
      items: ledger.data,
      actor: {
        fullName: actorFullName,
        roleName: actorRole,
      },
    }

    const htmlContent = generateInventoryMovementReportHtml(templateData)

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

      const pdfUint8Array = await page.pdf({
        format: 'A4',
        landscape: true,
        printBackground: true,
        displayHeaderFooter: true,
        headerTemplate: '<div></div>',
        footerTemplate: `
          <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 8.5px; color: #475569; width: 100%; display: flex; justify-content: space-between; align-items: center; padding: 0 10mm; border-top: 1px solid #e2e8f0; margin-top: 4px;">
            <span><strong>Generated by:</strong> ${actorFullName}${actorRole ? ` (${actorRole})` : ''} &nbsp;|&nbsp; ${DateTime.now().toFormat('LLL dd, yyyy hh:mm a')}</span>
            <span>Page <span class="pageNumber"></span> of <span class="totalPages"></span></span>
          </div>
        `,
        margin: {
          top: '10mm',
          bottom: '14mm',
          left: '10mm',
          right: '10mm',
        },
      })

      const timestamp = DateTime.now().toFormat('yyyyMMdd_HHmmss')
      const fileName = `inventory_movements_${params.preset || 'custom'}_${timestamp}.pdf`

      logger.info('Successfully compiled movement report PDF (%s bytes)', pdfUint8Array.length)

      return {
        pdfBuffer: Buffer.from(pdfUint8Array),
        fileName,
      }
    } finally {
      await browser.close()
    }
  }

  /**
   * Generates a CSV stream of stock movements.
   */
  public async exportCsv(
    params: StockMovementReportParams,
    user: User
  ): Promise<{ csvContent: string; fileName: string }> {
    const movements = await this.getMovements(params, user, { disablePagination: true })

    const headers = [
      'Timestamp',
      'SKU',
      'Product Name',
      'Variation Name',
      'Category',
      'Warehouse',
      'Transaction Type',
      'Reference Type',
      'Reference ID',
      'Previous Quantity',
      'Quantity Change',
      'New Quantity',
    ]

    const csvRows = [headers.join(',')]

    for (const item of movements.data) {
      const row = [
        `"${item.createdAt}"`,
        `"${item.sku.replace(/"/g, '""')}"`,
        `"${item.productName.replace(/"/g, '""')}"`,
        `"${(item.variationName || '').replace(/"/g, '""')}"`,
        `"${(item.categoryName || '').replace(/"/g, '""')}"`,
        `"${item.warehouseName.replace(/"/g, '""')}"`,
        `"${item.transactionType}"`,
        `"${item.referenceType}"`,
        `"${item.referenceId.replace(/"/g, '""')}"`,
        item.previousQuantity,
        item.quantity,
        item.newQuantity,
      ]
      csvRows.push(row.join(','))
    }

    const timestamp = DateTime.now().toFormat('yyyyMMdd_HHmmss')
    const fileName = `inventory_movements_${params.preset || 'custom'}_${timestamp}.csv`

    return {
      csvContent: csvRows.join('\n'),
      fileName,
    }
  }
}
