import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import {
  CreateSupplierRequestSchema,
  SuppliersIndexRequestSchema,
  UpdateSupplierRequestSchema,
  UuidSchema,
} from '@pentacore/validators'
import SupplerService from '#services/supplier_service'
import UnifiedPolicy from '#policies/unified_policy'
import { PermissionAction, PurchaseOrderType } from '@pentacore/models'
import { z } from 'zod'

@inject()
export default class SuppliersController {
  constructor(protected suppliers: SupplerService) {}

  async index({ logger, request, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.SUPPLIER_READ)
    logger.trace('SuppliersController index called', { query: request.qs() })
    const validateParams = SuppliersIndexRequestSchema.safeParse(request.qs())

    if (!validateParams.success) {
      logger.warn('Invalid parameters for SuppliersController index', validateParams.error)
      return response.badRequest(validateParams.error)
    }

    const suppliers = await this.suppliers.getSuppliers(validateParams.data)
    logger.trace('SuppliersController index succeeded')
    return response.ok({ data: suppliers })
  }

  async indexNames({ logger, request, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.SUPPLIER_READ)
    logger.trace('SuppliersController index names called')

    const validateParams = z
      .object({
        type: z.enum(PurchaseOrderType).optional(),
      })
      .safeParse(request.qs())

    if (!validateParams.success) {
      logger.warn('Invalid parameters for indexNames', validateParams.error)
      return response.badRequest(validateParams.error)
    }

    const suppliers = await this.suppliers.getSuppliersNames(validateParams.data)
    logger.trace('SuppliersController indexNames succeeded')
    return response.ok({ data: suppliers })
  }

  async store({ logger, request, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.SUPPLIER_MANAGE)
    logger.trace('SuppliersController store called', { body: request.body() })
    const validateRequest = CreateSupplierRequestSchema.safeParse(request.body())

    if (!validateRequest.success) {
      logger.warn('Invalid parameters for SuppliersController store', validateRequest.error.message)
      return response.badRequest(validateRequest.error.message)
    }

    const supplier = await this.suppliers.createSupplier(validateRequest.data)
    logger.trace('SuppliersController store succeeded', { supplierId: supplier.id })
    return response.created({ data: supplier })
  }

  async show({ logger, params, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.SUPPLIER_READ)
    logger.trace('SuppliersController show called', { params })
    const validateId = UuidSchema.safeParse(params)

    if (!validateId.success) {
      logger.warn('Invalid parameters for SuppliersController show', validateId.error)
      return response.badRequest(validateId.error)
    }

    const supplier = await this.suppliers.getSupplierById(validateId.data.id)
    logger.trace('SuppliersController show succeeded', { supplierId: supplier.id })
    return response.ok({ data: supplier })
  }

  async update({ logger, params, request, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.SUPPLIER_MANAGE)
    logger.trace('SuppliersController update called', { params, body: request.body() })
    const validateId = UuidSchema.safeParse(params)
    const validateRequest = UpdateSupplierRequestSchema.safeParse(request.body())

    if (!validateId.success) {
      logger.warn('Invalid parameters for SuppliersController update (id)', validateId.error)
      return response.badRequest(validateId.error)
    }

    if (!validateRequest.success) {
      logger.warn(
        'Invalid parameters for SuppliersController update (body)',
        validateRequest.error.message
      )

      return response.badRequest(validateRequest.error.message)
    }

    const supplier = await this.suppliers.updateSupplier(validateId.data.id, validateRequest.data)
    logger.trace('SuppliersController update succeeded', { supplierId: supplier.id })
    return response.ok({ data: supplier })
  }

  async destroy({ logger, params, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.SUPPLIER_MANAGE)
    logger.trace('SuppliersController destroy called', { params })
    const validateId = UuidSchema.safeParse(params)

    if (!validateId.success) {
      logger.warn('Invalid parameters for SuppliersController destroy', validateId.error)
      return response.badRequest(validateId.error)
    }

    await this.suppliers.deleteSupplier(validateId.data.id as unknown as number)
    logger.trace('SuppliersController destroy succeeded', { supplierId: validateId.data.id })
    return response.noContent()
  }

  async adjustCredit({ logger, auth, params, request, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.SUPPLIER_MANAGE)
    logger.trace('SuppliersController adjustCredit called', { params, body: request.body() })

    const validateId = UuidSchema.safeParse(params)
    if (!validateId.success) {
      logger.warn('Invalid supplier ID for adjustCredit', validateId.error)
      return response.badRequest(validateId.error)
    }

    const validateBody = z.object({ amount: z.number() }).safeParse(request.body())
    if (!validateBody.success) {
      logger.warn('Invalid body for adjustCredit', validateBody.error.message)
      return response.badRequest(validateBody.error.message)
    }

    try {
      const supplier = await this.suppliers.adjustCredit(
        validateId.data.id,
        validateBody.data.amount,
        auth.user!,
        { request, response } as any
      )
      logger.trace('SuppliersController adjustCredit succeeded', { supplierId: supplier.id })
      return response.ok({ data: supplier })
    } catch (error: unknown) {
      logger.error('Error adjusting supplier credit', error)
      return response.internalServerError({
        message: 'Failed to adjust supplier credit',
        details: error instanceof Error ? error.message : String(error),
      })
    }
  }
}
