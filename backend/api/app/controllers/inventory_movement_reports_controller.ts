import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import { InventoryMovementReportsService } from '#services/inventory_movement_reports_service'
import { StockMovementReportParamsSchema } from '@pentacore/validators'
import UnifiedPolicy from '#policies/unified_policy'
import { PermissionAction } from '@pentacore/models'

@inject()
export default class InventoryMovementReportsController {
  constructor(protected reportsService: InventoryMovementReportsService) {}

  /**
   * GET /api/v1/inventory/reports/movements/summary
   * Fetches high-level movement volume totals and breakdown by transaction type.
   */
  async summary({ logger, request, response, auth, bouncer }: HttpContext) {
    logger.trace('Retrieving stock movement report summary', request.qs())
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.INVENTORY_READ)

    const parseResult = StockMovementReportParamsSchema.safeParse(request.qs())
    if (!parseResult.success) {
      logger.warn('Invalid stock movement report summary params: %o', parseResult.error)
      return response.badRequest(parseResult.error)
    }

    const user = auth.user!
    const summary = await this.reportsService.getSummary(parseResult.data, user)
    return response.ok(summary)
  }

  /**
   * GET /api/v1/inventory/reports/movements/ledger
   * Fetches paginated itemized stock movement records.
   */
  async ledger({ logger, request, response, auth, bouncer }: HttpContext) {
    logger.trace('Retrieving stock movement report ledger', request.qs())
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.INVENTORY_READ)

    const parseResult = StockMovementReportParamsSchema.safeParse(request.qs())
    if (!parseResult.success) {
      logger.warn('Invalid stock movement report ledger params: %o', parseResult.error)
      return response.badRequest(parseResult.error)
    }

    const user = auth.user!
    const ledger = await this.reportsService.getMovements(parseResult.data, user)
    return response.ok(ledger)
  }

  /**
   * GET /api/v1/inventory/reports/movements/pdf
   * Streams a printable landscape A4 PDF report compiled with Puppeteer.
   */
  async pdf({ logger, request, response, auth, bouncer }: HttpContext) {
    logger.trace('Generating stock movement report PDF', request.qs())
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.INVENTORY_REPORTS_CREATE)

    const parseResult = StockMovementReportParamsSchema.safeParse(request.qs())
    if (!parseResult.success) {
      logger.warn('Invalid stock movement report PDF params: %o', parseResult.error)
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
   * GET /api/v1/inventory/reports/movements/export
   * Generates and downloads a CSV export of the stock movements.
   */
  async export({ logger, request, response, auth, bouncer }: HttpContext) {
    logger.trace('Exporting stock movement report CSV', request.qs())
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.INVENTORY_REPORTS_CREATE)

    const parseResult = StockMovementReportParamsSchema.safeParse(request.qs())
    if (!parseResult.success) {
      logger.warn('Invalid stock movement report export params: %o', parseResult.error)
      return response.badRequest(parseResult.error)
    }

    const user = auth.user!
    const { csvContent, fileName } = await this.reportsService.exportCsv(parseResult.data, user)

    response.header('Content-Type', 'text/csv; charset=utf-8')
    response.header('Content-Disposition', `attachment; filename="${fileName}"`)

    return response.send(csvContent)
  }
}
