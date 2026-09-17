import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import ShippingZonesService from '#services/shipping_zones_service'
import {
  ShippingZoneIndexParamsSchema,
  ShippingZoneCreateRequestSchema,
  ShippingZoneUpdateRequestSchema,
  ShippingZoneCitiesRequestSchema,
  ShippingZoneRatesRequestSchema,
  ShippingFeeCalculateParamsSchema,
} from '@pentacore/validators'
import UnifiedPolicy from '#policies/unified_policy'
import { PermissionAction } from '@pentacore/models'
import { z } from 'zod'

@inject()
export default class ShippingZonesController {
  constructor(protected shippingZones: ShippingZonesService) {}

  async index({ logger, request, response, bouncer }: HttpContext) {
    logger.trace('ShippingZonesController index called', { qs: request.qs() })
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.DELIVERY_ZONES_MANAGE)

    const validateParams = ShippingZoneIndexParamsSchema.safeParse(request.qs())
    if (!validateParams.success) {
      logger.warn('Invalid parameters for ShippingZonesController index', validateParams.error)
      return response.badRequest(validateParams.error)
    }

    const result = await this.shippingZones.getShippingZones(validateParams.data)
    return response.ok(result)
  }

  async getAssignedCities({ logger, response, bouncer }: HttpContext) {
    logger.trace('ShippingZonesController getAssignedCities called')
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.DELIVERY_ZONES_MANAGE)
    const assigned = await this.shippingZones.getAssignedCities()
    return response.ok({ data: assigned })
  }

  async show({ logger, params, response, bouncer }: HttpContext) {
    logger.trace('ShippingZonesController show called', { params })
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.DELIVERY_ZONES_MANAGE)

    const validateId = z.coerce.number().positive().min(1).safeParse(params.id)
    if (!validateId.success) {
      logger.warn('Invalid ID for ShippingZonesController show', validateId.error)
      return response.badRequest(validateId.error)
    }

    const zone = await this.shippingZones.getShippingZoneById(validateId.data)
    return response.ok({ data: zone })
  }

  async store(ctx: HttpContext) {
    const { logger, request, response, bouncer, auth } = ctx
    logger.trace('ShippingZonesController store called', { body: request.body() })
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.DELIVERY_ZONES_MANAGE)

    const validateRequest = ShippingZoneCreateRequestSchema.safeParse(request.body())
    if (!validateRequest.success) {
      logger.warn('Invalid payload for ShippingZonesController store', validateRequest.error)
      return response.badRequest(validateRequest.error)
    }

    const zone = await this.shippingZones.createShippingZone(validateRequest.data, auth.user, ctx)
    return response.created({ data: zone })
  }

  async update(ctx: HttpContext) {
    const { logger, params, request, response, bouncer, auth } = ctx
    logger.trace('ShippingZonesController update called', { params, body: request.body() })
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.DELIVERY_ZONES_MANAGE)

    const validateId = z.coerce.number().positive().min(1).safeParse(params.id)
    if (!validateId.success) {
      logger.warn('Invalid ID for ShippingZonesController update', validateId.error)
      return response.badRequest(validateId.error)
    }

    const validateRequest = ShippingZoneUpdateRequestSchema.safeParse(request.body())
    if (!validateRequest.success) {
      logger.warn('Invalid payload for ShippingZonesController update', validateRequest.error)
      return response.badRequest(validateRequest.error)
    }

    const zone = await this.shippingZones.updateShippingZone(
      validateId.data,
      validateRequest.data,
      auth.user,
      ctx
    )
    return response.ok({ data: zone })
  }

  async destroy(ctx: HttpContext) {
    const { logger, params, response, bouncer, auth } = ctx
    logger.trace('ShippingZonesController destroy called', { params })
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.DELIVERY_ZONES_MANAGE)

    const validateId = z.coerce.number().positive().min(1).safeParse(params.id)
    if (!validateId.success) {
      logger.warn('Invalid ID for ShippingZonesController destroy', validateId.error)
      return response.badRequest(validateId.error)
    }

    await this.shippingZones.deleteShippingZone(validateId.data, auth.user, ctx)
    return response.noContent()
  }

  async assignCities(ctx: HttpContext) {
    const { logger, params, request, response, bouncer, auth } = ctx
    logger.trace('ShippingZonesController assignCities called', { params, body: request.body() })
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.DELIVERY_ZONES_MANAGE)

    const validateId = z.coerce.number().positive().min(1).safeParse(params.id)
    if (!validateId.success) {
      logger.warn('Invalid ID for ShippingZonesController assignCities', validateId.error)
      return response.badRequest(validateId.error)
    }

    const validateRequest = ShippingZoneCitiesRequestSchema.safeParse(request.body())
    if (!validateRequest.success) {
      logger.warn('Invalid payload for ShippingZonesController assignCities', validateRequest.error)
      return response.badRequest(validateRequest.error)
    }

    const result = await this.shippingZones.assignCities(
      validateId.data,
      validateRequest.data.cityCodes,
      auth.user,
      ctx
    )
    return response.ok({ data: result })
  }

  async setCities(ctx: HttpContext) {
    const { logger, params, request, response, bouncer, auth } = ctx
    logger.trace('ShippingZonesController setCities called', { params, body: request.body() })
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.DELIVERY_ZONES_MANAGE)

    const validateId = z.coerce.number().positive().min(1).safeParse(params.id)
    if (!validateId.success) {
      logger.warn('Invalid ID for ShippingZonesController setCities', validateId.error)
      return response.badRequest(validateId.error)
    }

    const validateRequest = ShippingZoneCitiesRequestSchema.safeParse(request.body())
    if (!validateRequest.success) {
      logger.warn('Invalid payload for ShippingZonesController setCities', validateRequest.error)
      return response.badRequest(validateRequest.error)
    }

    const result = await this.shippingZones.setCities(
      validateId.data,
      validateRequest.data.cityCodes,
      auth.user,
      ctx
    )
    return response.ok({ data: result })
  }

  async removeCity(ctx: HttpContext) {
    const { logger, params, response, bouncer, auth } = ctx
    logger.trace('ShippingZonesController removeCity called', { params })
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.DELIVERY_ZONES_MANAGE)

    const validateId = z.coerce.number().positive().min(1).safeParse(params.id)
    if (!validateId.success) {
      logger.warn('Invalid ID for ShippingZonesController removeCity', validateId.error)
      return response.badRequest(validateId.error)
    }

    const validateCityCode = z.string().min(1).safeParse(params.city_code)
    if (!validateCityCode.success) {
      logger.warn(
        'Invalid city_code for ShippingZonesController removeCity',
        validateCityCode.error
      )
      return response.badRequest(validateCityCode.error)
    }

    await this.shippingZones.removeCity(validateId.data, validateCityCode.data, auth.user, ctx)
    return response.noContent()
  }

  async updateRates(ctx: HttpContext) {
    const { logger, params, request, response, bouncer, auth } = ctx
    logger.trace('ShippingZonesController updateRates called', { params, body: request.body() })
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.DELIVERY_ZONES_MANAGE)

    const validateId = z.coerce.number().positive().min(1).safeParse(params.id)
    if (!validateId.success) {
      logger.warn('Invalid ID for ShippingZonesController updateRates', validateId.error)
      return response.badRequest(validateId.error)
    }

    const validateRequest = ShippingZoneRatesRequestSchema.safeParse(request.body())
    if (!validateRequest.success) {
      logger.warn('Invalid payload for ShippingZonesController updateRates', validateRequest.error)
      return response.badRequest(validateRequest.error)
    }

    const result = await this.shippingZones.updateRates(
      validateId.data,
      validateRequest.data.rates,
      auth.user,
      ctx
    )
    return response.ok({ data: result })
  }

  async calculateFee({ logger, request, response }: HttpContext) {
    logger.trace('ShippingZonesController calculateFee called', { body: request.body() })

    const validateParams = ShippingFeeCalculateParamsSchema.safeParse(request.body())
    if (!validateParams.success) {
      logger.warn('Invalid payload for calculateFee', validateParams.error)
      return response.badRequest(validateParams.error)
    }

    const result = await this.shippingZones.calculateFee(validateParams.data)
    return response.ok({ data: result })
  }
}
