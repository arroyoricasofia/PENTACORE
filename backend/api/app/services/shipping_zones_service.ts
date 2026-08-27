import ShippingZone from '#models/shipping_zone'
import ShippingRate from '#models/shipping_rate'
import ZoneCity from '#models/zone_city'
import Variation from '#models/variation'
import logger from '@adonisjs/core/services/logger'
import db from '@adonisjs/lucid/services/db'
import { inject } from '@adonisjs/core'
import { Exception } from '@adonisjs/core/exceptions'
import AuditService from '#services/audit_service'
import type User from '#models/user'
import type { HttpContext } from '@adonisjs/core/http'
import type {
  ShippingZoneIndexParams,
  ShippingZoneCreateRequest,
  ShippingZoneUpdateRequest,
  ShippingZoneRateItem,
  ShippingFeeCalculateParams,
} from '@pentacore/validators'
import { ItemClass, type ShippingFeeCalculationResult } from '@pentacore/models'

@inject()
export default class ShippingZonesService {
  constructor(protected audit: AuditService) {}

  async getShippingZones(params?: ShippingZoneIndexParams) {
    logger.info('ShippingZonesService getShippingZones called', { params })

    const query = ShippingZone.query()
      .withCount('zoneCities', (q) => q.as('cities_count'))
      .preload('rates', (q) => {
        q.preload('warehouse', (w) => w.select('id', 'name'))
      })

    if (params?.query) {
      query.whereILike('name', `%${params.query.trim()}%`)
    }

    if (params?.isActive !== undefined) {
      query.where('isActive', params.isActive)
    }

    query.orderBy('is_default', 'desc').orderBy('name', 'asc')

    const paginated = await query.paginate(params?.page || 1, params?.pageSize || 20)
    const serialized = paginated.serialize()

    return {
      ...serialized,
      data: paginated.all().map((zone) => ({
        ...zone.serialize(),
        citiesCount: Number(zone.$extras.cities_count || 0),
      })),
    }
  }

  async getAssignedCities() {
    logger.info('ShippingZonesService getAssignedCities called')
    const zoneCities = await ZoneCity.query()
      .preload('zone', (q) => {
        q.select('id', 'name', 'isActive', 'isDefault')
      })
      .whereHas('zone', (q) => {
        q.where('is_default', false)
      })
      .orderBy('city_code', 'asc')

    return zoneCities.map((zc) => ({
      cityCode: zc.cityCode,
      zoneId: zc.zoneId,
      zoneName: zc.zone?.name ?? `Zone #${zc.zoneId}`,
      isActive: zc.zone?.isActive ?? true,
    }))
  }

  async getShippingZoneById(id: number) {
    logger.info('ShippingZonesService getShippingZoneById called', { id })

    const zone = await ShippingZone.query()
      .where('id', id)
      .withCount('zoneCities', (q) => q.as('cities_count'))
      .preload('cities', (q) => {
        q.preload('provinceRel').orderBy('name', 'asc')
      })
      .preload('rates', (q) => {
        q.preload('warehouse', (w) => w.select('id', 'name')).orderBy('warehouse_id', 'asc')
      })
      .firstOrFail()

    const serialized = zone.serialize()
    return {
      ...serialized,
      citiesCount: Number(zone.$extras.cities_count || 0),
    }
  }

  async createShippingZone(payload: ShippingZoneCreateRequest, actor?: User, ctx?: HttpContext) {
    logger.info('ShippingZonesService createShippingZone called', { payload })

    const trx = await db.transaction()

    try {
      const zone = await ShippingZone.create(
        {
          name: payload.name.trim(),
          isActive: payload.isActive ?? true,
          isDefault: false,
        },
        { client: trx }
      )

      if (payload.cityCodes && payload.cityCodes.length > 0) {
        const uniqueCityCodes = Array.from(new Set(payload.cityCodes.filter(Boolean)))

        // Move cities from other zones
        await ZoneCity.query({ client: trx }).whereIn('cityCode', uniqueCityCodes).delete()

        await ZoneCity.createMany(
          uniqueCityCodes.map((cityCode) => ({
            zoneId: zone.id,
            cityCode,
          })),
          { client: trx }
        )
      }

      if (payload.rates && payload.rates.length > 0) {
        await ShippingRate.createMany(
          payload.rates.map((rate) => ({
            zoneId: zone.id,
            warehouseId: rate.warehouseId,
            itemClass: rate.itemClass,
            cost: rate.cost,
          })),
          { client: trx }
        )
      }

      await trx.commit()
      logger.info('Shipping zone created successfully', { zoneId: zone.id })

      if (actor) {
        await this.audit.log(actor, {
          event: 'shipping_zone.created',
          auditableType: 'ShippingZone',
          auditableId: zone.id.toString(),
          newValues: zone.toJSON(),
          ctx,
        })
      }

      return this.getShippingZoneById(zone.id)
    } catch (error) {
      await trx.rollback()
      logger.error('Failed to create shipping zone', { error })
      throw error
    }
  }

  async updateShippingZone(
    id: number,
    payload: ShippingZoneUpdateRequest,
    actor?: User,
    ctx?: HttpContext
  ) {
    logger.info('ShippingZonesService updateShippingZone called', { id, payload })

    const zone = await ShippingZone.findOrFail(id)

    if (zone.isDefault && payload.isActive === false) {
      throw new Exception('Cannot deactivate the default shipping zone', { status: 422 })
    }

    const oldValues = zone.toJSON()

    if (payload.name !== undefined) {
      zone.name = payload.name.trim()
    }

    if (payload.isActive !== undefined) {
      zone.isActive = payload.isActive
    }

    await zone.save()

    if (actor) {
      await this.audit.log(actor, {
        event: 'shipping_zone.updated',
        auditableType: 'ShippingZone',
        auditableId: zone.id.toString(),
        oldValues,
        newValues: zone.toJSON(),
        ctx,
      })
    }

    return zone
  }

  async assignCities(id: number, cityCodes: string[], actor?: User, ctx?: HttpContext) {
    logger.info('ShippingZonesService assignCities called', { id, count: cityCodes.length })

    const zone = await ShippingZone.findOrFail(id)
    const uniqueCityCodes = Array.from(new Set(cityCodes.filter(Boolean)))

    if (uniqueCityCodes.length === 0) {
      return this.getShippingZoneById(zone.id)
    }

    const trx = await db.transaction()
    try {
      // Remove these cities from any zones (moving them to this zone)
      await ZoneCity.query({ client: trx }).whereIn('cityCode', uniqueCityCodes).delete()

      await ZoneCity.createMany(
        uniqueCityCodes.map((cityCode) => ({
          zoneId: zone.id,
          cityCode,
        })),
        { client: trx }
      )

      await trx.commit()

      if (actor) {
        await this.audit.log(actor, {
          event: 'shipping_zone.cities_assigned',
          auditableType: 'ShippingZone',
          auditableId: zone.id.toString(),
          newValues: { cityCodes: uniqueCityCodes },
          ctx,
        })
      }

      return this.getShippingZoneById(zone.id)
    } catch (error) {
      await trx.rollback()
      logger.error('Failed to assign cities to shipping zone', { error })
      throw error
    }
  }

  async removeCity(id: number, cityCode: string, actor?: User, ctx?: HttpContext) {
    logger.info('ShippingZonesService removeCity called', { id, cityCode })

    const zone = await ShippingZone.findOrFail(id)

    await ZoneCity.query().where('zoneId', zone.id).where('cityCode', cityCode).delete()

    if (actor) {
      await this.audit.log(actor, {
        event: 'shipping_zone.city_removed',
        auditableType: 'ShippingZone',
        auditableId: zone.id.toString(),
        oldValues: { cityCode },
        ctx,
      })
    }

    return true
  }

  async setCities(id: number, cityCodes: string[], actor?: User, ctx?: HttpContext) {
    logger.info('ShippingZonesService setCities called', { id, count: cityCodes.length })

    const zone = await ShippingZone.findOrFail(id)
    const uniqueCityCodes = Array.from(new Set(cityCodes.filter(Boolean)))

    const trx = await db.transaction()
    try {
      // Clear current cities from this zone
      await ZoneCity.query({ client: trx }).where('zoneId', zone.id).delete()

      if (uniqueCityCodes.length > 0) {
        // Also remove from any other zones to guarantee 1 zone per city
        await ZoneCity.query({ client: trx }).whereIn('cityCode', uniqueCityCodes).delete()

        await ZoneCity.createMany(
          uniqueCityCodes.map((cityCode) => ({
            zoneId: zone.id,
            cityCode,
          })),
          { client: trx }
        )
      }

      await trx.commit()

      if (actor) {
        await this.audit.log(actor, {
          event: 'shipping_zone.cities_set',
          auditableType: 'ShippingZone',
          auditableId: zone.id.toString(),
          newValues: { cityCodes: uniqueCityCodes },
          ctx,
        })
      }

      return this.getShippingZoneById(zone.id)
    } catch (error) {
      await trx.rollback()
      logger.error('Failed to set cities for shipping zone', { error })
      throw error
    }
  }

  async updateRates(id: number, rates: ShippingZoneRateItem[], actor?: User, ctx?: HttpContext) {
    logger.info('ShippingZonesService updateRates called', { id, ratesCount: rates.length })

    const zone = await ShippingZone.findOrFail(id)

    const trx = await db.transaction()
    try {
      if (!zone.isDefault) {
        const enabledWarehouseIds = Array.from(new Set(rates.map((r) => r.warehouseId)))
        await ShippingRate.query({ client: trx })
          .where('zoneId', zone.id)
          .whereNotIn('warehouseId', enabledWarehouseIds)
          .delete()
      }

      for (const rate of rates) {
        await ShippingRate.updateOrCreate(
          {
            zoneId: zone.id,
            warehouseId: rate.warehouseId,
            itemClass: rate.itemClass,
          },
          {
            cost: rate.cost,
          },
          { client: trx }
        )
      }

      await trx.commit()

      if (actor) {
        await this.audit.log(actor, {
          event: 'shipping_zone.rates_updated',
          auditableType: 'ShippingZone',
          auditableId: zone.id.toString(),
          newValues: { rates },
          ctx,
        })
      }

      return this.getShippingZoneById(zone.id)
    } catch (error) {
      await trx.rollback()
      logger.error('Failed to update rates for shipping zone', { error })
      throw error
    }
  }

  async deleteShippingZone(id: number, actor?: User, ctx?: HttpContext) {
    logger.info('ShippingZonesService deleteShippingZone called', { id })

    const zone = await ShippingZone.findOrFail(id)

    if (zone.isDefault) {
      throw new Exception('Cannot delete the default shipping zone', { status: 422 })
    }

    const oldValues = zone.toJSON()
    await zone.delete()

    if (actor) {
      await this.audit.log(actor, {
        event: 'shipping_zone.deleted',
        auditableType: 'ShippingZone',
        auditableId: id.toString(),
        oldValues,
        ctx,
      })
    }

    return true
  }

  async calculateFee(params: ShippingFeeCalculateParams): Promise<ShippingFeeCalculationResult> {
    logger.info('ShippingZonesService calculateFee called', { params })

    // 1. Resolve itemClass from variationIds (or direct fallback param)
    let resolvedItemClass: ItemClass = (params.itemClass as ItemClass) || ItemClass.LIGHT
    let hasHeavyItem = false

    if (params.variationIds && params.variationIds.length > 0) {
      const variations = await Variation.query()
        .whereIn('id', params.variationIds)
        .preload('product', (productQuery) => {
          productQuery.preload('category')
        })

      hasHeavyItem = variations.some((v) => v.product?.category?.itemClass === ItemClass.HEAVY)

      resolvedItemClass = hasHeavyItem ? ItemClass.HEAVY : ItemClass.LIGHT
    }

    // 2. Check if city belongs to a custom active zone
    const zoneCity = await ZoneCity.query()
      .where('cityCode', params.cityCode)
      .preload('zone')
      .first()

    let resolvedZone: ShippingZone | null = null
    let isDefaultFallback = false

    if (zoneCity?.zone && zoneCity.zone.isActive) {
      resolvedZone = zoneCity.zone
    } else {
      resolvedZone = await ShippingZone.query().where('isDefault', true).firstOrFail()
      isDefaultFallback = true
    }

    // 3. Fetch shipping rate for resolved zone, warehouse, and resolved item class
    let rate = await ShippingRate.query()
      .where('zoneId', resolvedZone.id)
      .where('warehouseId', params.warehouseId)
      .where('itemClass', resolvedItemClass)
      .first()

    // 4. If rate not configured in custom zone, fallback to default zone rate
    if (!rate && !isDefaultFallback) {
      const defaultZone = await ShippingZone.query().where('isDefault', true).first()
      if (defaultZone) {
        rate = await ShippingRate.query()
          .where('zoneId', defaultZone.id)
          .where('warehouseId', params.warehouseId)
          .where('itemClass', resolvedItemClass)
          .first()

        if (rate) {
          resolvedZone = defaultZone
          isDefaultFallback = true
        }
      }
    }

    if (!rate) {
      throw new Exception(
        `Shipping rate is not configured for this warehouse and item class (${resolvedItemClass})`,
        { status: 404 }
      )
    }

    return {
      cost: Number(rate.cost),
      zoneId: resolvedZone.id,
      zoneName: resolvedZone.name,
      isDefaultFallback,
      warehouseId: params.warehouseId,
      itemClass: resolvedItemClass,
      hasHeavyItem,
      variationIds: params.variationIds ?? [],
    }
  }
}
