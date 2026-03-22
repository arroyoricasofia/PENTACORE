import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import logger from '@adonisjs/core/services/logger'
import {
  CreateSupplierRequestSchema,
  SuppliersIndexRequestSchema,
  UpdateSupplierRequestSchema,
  UuidSchema,
} from '@pentacore/validators'
import SupplerService from '#services/supplier_service'

@inject()
export default class SuppliersController {
  constructor(protected suppliers: SupplerService) {}

  async index({ request, response }: HttpContext) {
    logger.info('SuppliersController index called', { query: request.qs() })
    const validateParams = SuppliersIndexRequestSchema.safeParse(request.qs())

    if (!validateParams.success) {
      logger.info(validateParams.error)
      logger.error('Invalid parameters for SuppliersController index', validateParams.error)
      return response.badRequest(validateParams.error)
    }

    const suppliers = await this.suppliers.getSuppliers(validateParams.data)
    logger.info('SuppliersController index succeeded')
    return response.ok({ data: suppliers })
  }

  async indexNames({ response }: HttpContext) {
    logger.info('SuppliersController index names called')

    const suppliers = await this.suppliers.getSuppliersNames()
    logger.info('SuppliersController indexNames succeeded')
    return response.ok({ data: suppliers })
  }

  async store({ request, response }: HttpContext) {
    logger.info('SuppliersController store called', { body: request.body() })
    const validateRequest = CreateSupplierRequestSchema.safeParse(request.body())

    if (!validateRequest.success) {
      logger.error('Invalid parameters for SuppliersController store', validateRequest.error)
      return response.badRequest(validateRequest.error)
    }

    const supplier = await this.suppliers.createSupplier(validateRequest.data)
    logger.info('SuppliersController store succeeded', { supplierId: supplier.id })
    return response.created({ data: supplier })
  }

  async show({ params, response }: HttpContext) {
    logger.info('SuppliersController show called', { params })
    const validateId = UuidSchema.safeParse(params)

    if (!validateId.success) {
      logger.error('Invalid parameters for SuppliersController show', validateId.error)
      return response.badRequest(validateId.error)
    }

    const supplier = await this.suppliers.getSupplierById(validateId.data.id)
    logger.info('SuppliersController show succeeded', { supplierId: supplier.id })
    return response.ok({ data: supplier })
  }

  async update({ params, request, response }: HttpContext) {
    logger.info('SuppliersController update called', { params, body: request.body() })
    const validateId = UuidSchema.safeParse(params)
    const validateRequest = UpdateSupplierRequestSchema.safeParse(request.body())

    if (!validateId.success) {
      logger.error('Invalid parameters for SuppliersController update (id)', validateId.error)
      return response.badRequest(validateId.error)
    }

    if (!validateRequest.success) {
      logger.error(
        'Invalid parameters for SuppliersController update (body)',
        validateRequest.error
      )

      return response.badRequest(validateRequest.error)
    }

    const supplier = await this.suppliers.updateSupplier(validateId.data.id, validateRequest.data)
    logger.info('SuppliersController update succeeded', { supplierId: supplier.id })
    return response.ok({ data: supplier })
  }

  async destroy({ params, response }: HttpContext) {
    logger.info('SuppliersController destroy called', { params })
    const validateId = UuidSchema.safeParse(params)

    if (!validateId.success) {
      logger.error('Invalid parameters for SuppliersController destroy', validateId.error)
      return response.badRequest(validateId.error)
    }

    await this.suppliers.deleteSupplier(validateId.data.id as unknown as number)
    logger.info('SuppliersController destroy succeeded', { supplierId: validateId.data.id })
    return response.noContent()
  }
}
