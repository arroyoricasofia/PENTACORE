import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import { InventoryReportsService } from '#services/inventory_reports_service'
import { InventoryReportParamsSchema } from '@pentacore/validators'
import UnifiedPolicy from '#policies/unified_policy'
import { PermissionAction } from '@pentacore/models'

@inject()
export default class InventoryReportsController {
  constructor(protected reportsService: InventoryReportsService) {}

  /**
   * GET /api/v1/inventory/reports/summary
   * Fetches high-level KPIs, valuation, and damage breakdown for a timeframe.
   */
  async summary({ logger, request, response, auth, bouncer }: HttpContext) {
    logger.trace('Retrieving inventory report summary', request.qs())
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.INVENTORY_READ)

    const parseResult = InventoryReportParamsSchema.safeParse(request.qs())
    if (!parseResult.success) {
      logger.warn('Invalid inventory report summary params: %o', parseResult.error)
      return response.badRequest(parseResult.error)
    }

    const user = auth.user!
    const summary = await this.reportsService.getSummary(parseResult.data, user)
    return response.ok(summary)
  }

  /**
   * GET /api/v1/inventory/reports/ledger
   * Fetches paginated itemized inventory movement ledger.
   */
  async ledger({ logger, request, response, auth, bouncer }: HttpContext) {
    logger.trace('Retrieving inventory report ledger', request.qs())
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.INVENTORY_READ)

    const parseResult = InventoryReportParamsSchema.safeParse(request.qs())
    if (!parseResult.success) {
      logger.warn('Invalid inventory report ledger params: %o', parseResult.error)
      return response.badRequest(parseResult.error)
    }

    const user = auth.user!
    const ledger = await this.reportsService.getLedger(parseResult.data, user)
    return response.ok(ledger)
  }

  /**
   * GET /api/v1/inventory/reports/pdf
   * Streams a printable landscape A4 PDF report compiled with Puppeteer.
   */
  async pdf({ logger, request, response, auth, bouncer }: HttpContext) {
    logger.trace('Generating inventory report PDF', request.qs())
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.INVENTORY_REPORTS_CREATE)

    const parseResult = InventoryReportParamsSchema.safeParse(request.qs())
    if (!parseResult.success) {
      logger.warn('Invalid inventory report PDF params: %o', parseResult.error)
      return response.badRequest(parseResult.error)
    }

    const user = auth.user!
    const { pdfBuffer, fileName } = await this.reportsService.generatePdfReport(
      parseResult.data,
      user
    )

    response.header('Content-Type', 'application/pdf')
    response.header('Content-Disposition', `inline; filename="${fileName}"`)
    response.header('Content-Length', pdfBuffer.length)

    return response.send(pdfBuffer)
  }

  /**
   * GET /api/v1/inventory/reports/export
   * Generates and downloads a CSV export of the inventory ledger.
   */
  async export({ logger, request, response, auth, bouncer }: HttpContext) {
    logger.trace('Exporting inventory report CSV', request.qs())
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.INVENTORY_REPORTS_CREATE)

    const parseResult = InventoryReportParamsSchema.safeParse(request.qs())
    if (!parseResult.success) {
      logger.warn('Invalid inventory report export params: %o', parseResult.error)
      return response.badRequest(parseResult.error)
    }

    const user = auth.user!
    const { csvContent, fileName } = await this.reportsService.exportCsv(parseResult.data, user)

    response.header('Content-Type', 'text/csv; charset=utf-8')
    response.header('Content-Disposition', `attachment; filename="${fileName}"`)

    return response.send(csvContent)
  }
}
