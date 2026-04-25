import logger from '@adonisjs/core/services/logger'
import AttributeValue from '#models/attribute_value'
import { MeasurementAbbreviations } from '@pentacore/models/enums/measurement_abbreviations.js'
import Attribute from '#models/attribute'
import { Measurement } from '@pentacore/models/enums/measurement.js'
import AuditService from '#services/audit_service'
import type User from '#models/user'
import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'

@inject()
export default class AttributeValuesService {
  constructor(protected audit: AuditService) {}
  async getAttributeValuesByAttributeId(attributeId: number) {
    logger.info('retrieving attribute values', { attributeId })

    const attributeValues = await AttributeValue.query()
      .withScopes((scopes) => scopes.ignoreDeleted())
      .where('attributeId', attributeId)
      .select('id', 'value')
      .orderBy('value', 'asc')
    logger.info('attribute values retrieved', { attributeValues })
    return attributeValues
  }

  async createAttributeValues(
    attributeId: number,
    values: string[],
    actor?: User,
    ctx?: HttpContext
  ) {
    logger.info('creating attribute values', { attributeId, values })

    const attribute = await Attribute.findOrFail(attributeId)

    const unit = MeasurementAbbreviations[attribute.measurement || Measurement.NONE]

    const attributeValuesData = values.map((value) => ({
      attributeId,
      value: value + unit,
    }))

    const attributes = await AttributeValue.createMany(attributeValuesData)
    logger.info('attribute values created', { attributeId, values })

    if (actor) {
      await this.audit.log(actor, {
        event: 'catalog.attribute_values_created',
        auditableType: 'Attribute',
        auditableId: attributeId.toString(),
        newValues: attributes.map((a) => a.toJSON()) as unknown as Record<string, unknown>,
        ctx,
      })
    }

    return attributes
  }

  async updateAttributeValue(id: number, newValue: string, actor?: User, ctx?: HttpContext) {
    logger.info('updating attribute value', { id, newValue })

    const attributeValue = await AttributeValue.findOrFail(id)
    const oldValues = attributeValue.toJSON()
    attributeValue.value = newValue
    await attributeValue.save()

    logger.info('attribute value updated', { attributeValue })

    if (actor) {
      await this.audit.log(actor, {
        event: 'catalog.attribute_value_updated',
        auditableType: 'AttributeValue',
        auditableId: attributeValue.id.toString(),
        oldValues,
        newValues: attributeValue.toJSON(),
        ctx,
      })
    }

    return attributeValue
  }

  async removeAttributeValue(id: number, actor?: User, ctx?: HttpContext) {
    logger.info('removing attribute value', { id })

    const attributeValue = await AttributeValue.findOrFail(id)
    if (!attributeValue) {
      logger.error('attribute value does not exist')
      throw new Error('Attribute value does not exist')
    }
    const oldValues = attributeValue.toJSON()

    await attributeValue.softDelete()
    logger.info('attribute value removed', { id })

    if (actor) {
      await this.audit.log(actor, {
        event: 'catalog.attribute_value_deleted',
        auditableType: 'AttributeValue',
        auditableId: attributeValue.id.toString(),
        oldValues,
        ctx,
      })
    }

    return true
  }
}
