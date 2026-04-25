import {
  type AttributeCreateRequest,
  type VariationAttributeUpdateRequest,
} from '@pentacore/validators'
import logger from '@adonisjs/core/services/logger'
import Attribute from '#models/attribute'
import AttributeValue from '#models/attribute_value'
import db from '@adonisjs/lucid/services/db'
import { MeasurementAbbreviations } from '@pentacore/models'
import Category from '#models/category'
import cache from '@adonisjs/cache/services/main'
import AuditService from '#services/audit_service'
import type User from '#models/user'
import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'

@inject()
export default class AttributesService {
  constructor(protected audit: AuditService) {}
  async createAttributes(
    categoryId: number,
    request: AttributeCreateRequest,
    actor?: User,
    ctx?: HttpContext
  ) {
    const attributeName = Object.keys(request.attributes)[0]

    logger.info('creating attribute', { names: attributeName })

    const category = await Category.findOrFail(categoryId)

    const attribute = await category.related('attributes').create({
      name: attributeName,
      measurement: request.measurement,
    })
    logger.info('attribute created', { attribute })

    const values = request.attributes[attributeName] ?? []
    const abbr = MeasurementAbbreviations[request.measurement]
    const attributeValuesData = values.map((value) => ({
      attributeId: attribute.id,
      value: value + abbr,
    }))

    if (attributeValuesData.length > 0) {
      await AttributeValue.createMany(attributeValuesData)
    }

    logger.info('attribute values created for', { attribute })

    await cache.delete({ key: 'categories_tree' })

    if (actor) {
      await this.audit.log(actor, {
        event: 'catalog.attribute_created',
        auditableType: 'Attribute',
        auditableId: attribute.id.toString(),
        newValues: attribute.toJSON(),
        ctx,
      })
    }

    return Attribute.query().where('id', attribute.id).preload('values').preload('values')
  }

  async updateAttribute(
    attributeId: number,
    request: VariationAttributeUpdateRequest,
    actor?: User,
    ctx?: HttpContext
  ) {
    logger.info('updating attribute', attributeId)

    const attribute = await Attribute.query().where('id', attributeId).first()
    if (!attribute) {
      throw new Error('Attribute not found')
    }
    const oldValues = attribute.toJSON()

    if (!request.attributeValues?.length) {
      if (request.name) {
        attribute.name = request.name

        if (request.measurement) {
          attribute.measurement = request.measurement
        }
        await attribute.save()

        if (actor) {
          await this.audit.log(actor, {
            event: 'catalog.attribute_updated',
            auditableType: 'Attribute',
            auditableId: attribute.id.toString(),
            oldValues,
            newValues: attribute.toJSON(),
            ctx,
          })
        }
      }
      return attribute
    }

    const idsToValidate = request.attributeValues
      .filter((av) => av && (av.action === 'update' || av.action === 'delete'))
      .map((av) => av!.id)

    const idsToDelete = request.attributeValues
      .filter((av) => av?.action === 'delete')
      .map((av) => av!.id)

    const existingRecords =
      idsToValidate.length > 0 ? await AttributeValue.query().whereIn('id', idsToValidate) : []

    const existingIds = new Set(existingRecords.map((r) => r.id))

    const missingIds = idsToValidate.filter((id) => !existingIds.has(id))
    if (missingIds.length > 0) {
      throw new Error(`Attribute values not found: ${missingIds.join(', ')}`)
    }

    if (idsToDelete.length > 0) {
      const linkedVariations = await AttributeValue.query()
        .whereIn('id', idsToDelete)
        .has('variations', '>', 0)
        .preload('variations', (q) => q.preload('product'))

      if (linkedVariations.length > 0) {
        const errors = linkedVariations.map((av) => ({
          id: av.id,
          products: av.variations.map((v) => v.product.name),
        }))
        throw new Error(
          `Cannot delete attribute values linked to products: ${JSON.stringify(errors)}`
        )
      }
    }

    const trx = await db.transaction()

    try {
      attribute.useTransaction(trx).merge({
        name: request.name ?? attribute.name,
        measurement: request.measurement ?? attribute.measurement,
      })

      for (const attributeValue of request.attributeValues) {
        if (!attributeValue) continue

        switch (attributeValue.action) {
          case 'add':
            await AttributeValue.create(
              { attributeId: attribute.id, value: attributeValue.value },
              { client: trx }
            )
            break
          case 'update':
            await AttributeValue.query({ client: trx })
              .where('id', attributeValue.id)
              .update({ value: attributeValue.value })
            break
          case 'delete':
            const value = await AttributeValue.query({ client: trx })
              .where('id', attributeValue.id)
              .firstOrFail()

            value.useTransaction(trx).softDelete()
            break
        }
      }

      await attribute.useTransaction(trx).save()
      await trx.commit()

      await cache.delete({ key: 'categories_tree' })

      if (actor) {
        await this.audit.log(actor, {
          event: 'catalog.attribute_updated',
          auditableType: 'Attribute',
          auditableId: attribute.id.toString(),
          oldValues,
          newValues: attribute.toJSON(),
          ctx,
        })
      }

      return attribute
    } catch (error) {
      await trx.rollback()
      throw error
    }
  }

  async deleteAttribute(attributeId: number, actor?: User, ctx?: HttpContext) {
    logger.info('deleting attribute', attributeId)

    const attribute = await Attribute.query()
      .where('id', attributeId)
      .preload('values')
      .firstOrFail()
    const oldValues = attribute.toJSON()

    await attribute.delete()
    logger.info('attribute deleted', { attributeId })

    await Promise.all(attribute.values.map((av) => av.delete()))
    logger.info('attribute values deleted for attribute', { attributeId })

    await cache.delete({ key: 'categories_tree' })

    if (actor) {
      await this.audit.log(actor, {
        event: 'catalog.attribute_deleted',
        auditableType: 'Attribute',
        auditableId: attribute.id.toString(),
        oldValues,
        ctx,
      })
    }

    return true
  }
}
