import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import UnifiedPolicy from '#policies/unified_policy'
import { PermissionAction } from '@pentacore/models'
import {
  SupplierStockVariationParamSchema,
  SupplierStocksIndexRequestSchema,
  UpdateSupplierStocksRequestSchema,
} from '@pentacore/validators'
import SupplierStockService from '#services/supplier_stock_service'
import { parseError } from '#helpers/error_narrowing'

@inject()
export default class SupplierStocksController {
  constructor(protected supplierStocks: SupplierStockService) {}

  async index({ request, response, bouncer, logger }: HttpContext) {
    logger.trace('SupplierStocksController index called', { query: request.qs() })
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.INVENTORY_READ)

    const validateRequest = SupplierStocksIndexRequestSchema.safeParse(request.qs())
    if (!validateRequest.success) {
      logger.warn(
        'Invalid query parameters for SupplierStocksController.index',
        validateRequest.error
      )
      return response.badRequest(validateRequest.error)
    }

    try {
      const result = await this.supplierStocks.indexSupplierStocks(validateRequest.data)
      return response.ok(result)
    } catch (error) {
      const parsedError = parseError(error)
      logger.error('Error in SupplierStocksController.index', error)
      return response
        .status(parsedError.status || 500)
        .send({ message: parsedError.message || 'Failed to fetch supplier stocks' })
    }
  }

  async show({ params, response, bouncer, logger }: HttpContext) {
    logger.trace('SupplierStocksController show called', { params })
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.INVENTORY_READ)

    const validateParams = SupplierStockVariationParamSchema.safeParse(params)
    if (!validateParams.success) {
      logger.warn('Invalid parameters for SupplierStocksController.show', validateParams.error)
      return response.badRequest(validateParams.error)
    }

    try {
      const data = await this.supplierStocks.getSupplierStocks(validateParams.data.variationId)
      return response.ok({ data })
    } catch (error) {
      const parsedError = parseError(error)
      logger.error('Error in SupplierStocksController.show', error)
      return response
        .status(parsedError.status || 500)
        .send({ message: parsedError.message || 'Failed to fetch supplier stocks' })
    }
  }

  async update({ params, request, response, auth, bouncer, logger }: HttpContext) {
    logger.trace('SupplierStocksController update called', { params, body: request.body() })
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.INVENTORY_UPDATE)

    const validateParams = SupplierStockVariationParamSchema.safeParse(params)
    if (!validateParams.success) {
      logger.warn('Invalid parameters for SupplierStocksController.update', validateParams.error)
      return response.badRequest(validateParams.error)
    }

    const validateBody = UpdateSupplierStocksRequestSchema.safeParse(request.body())
    if (!validateBody.success) {
      logger.warn('Invalid request body for SupplierStocksController.update', validateBody.error)
      return response.badRequest(validateBody.error)
    }

    const user = auth.user!

    try {
      const result = await this.supplierStocks.updateSupplierStocks(
        validateParams.data.variationId,
        validateBody.data,
        user
      )

      return response.ok({
        message: 'Commitments updated successfully',
        ...result,
      })
    } catch (error) {
      const parsedError = parseError(error)
      logger.error('Error in SupplierStocksController.update', error)
      return response
        .status(parsedError.status || 500)
        .send({ message: parsedError.message || 'Failed to update supplier commitments' })
    }
  }
}
