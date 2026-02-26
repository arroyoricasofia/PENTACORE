import {
  type AttributeCreateRequest,
  type VariationAttributeUpdateRequest,
} from '@pentacore/validators'
import logger from '@adonisjs/core/services/logger'
import Attribute from '#models/attribute'
import AttributeValue from '#models/attribute_value'
import db from '@adonisjs/lucid/services/db'

export default class AttributesService {
  async createAttributes(request: AttributeCreateRequest) {
    const attributeNames = Object.keys(request.attributes)

    logger.info('creating attributes', { names: attributeNames })

    const attributes = await Attribute.createMany(
      attributeNames.map((name) => ({
        name,
        measurement: request.measurement,
      }))
    )
    logger.info('attributes created', { attributes })

    const attributeValuesData = attributes.flatMap((attribute, index) => {
      const values = request.attributes[attributeNames[index]] ?? []
      return values.map((value) => ({
        attributeId: attribute.id,
        value,
      }))
    })

    if (attributeValuesData.length > 0) {
      await AttributeValue.createMany(attributeValuesData)
    }

    logger.info('attribute values created for', { attributes })
    return attributes
  }

  async updateAttribute(attributeId: number, request: VariationAttributeUpdateRequest) {
    logger.info('updating attribute', attributeId)

    const attribute = await Attribute.query().where('id', attributeId).first()
    if (!attribute) {
      throw new Error('Attribute not found')
    }

    if (!request.attributeValues?.length) {
      if (request.name) {
        attribute.name = request.name

        if (request.measurement) {
          attribute.measurement = request.measurement
        }
        await attribute.save()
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

      return attribute
    } catch (error) {
      await trx.rollback()
      throw error
    }
  }

  async deleteAttribute(attributeId: number) {
    logger.info('deleting attribute', attributeId)

    const attribute = await Attribute.query()
      .where('id', attributeId)
      .preload('values')
      .firstOrFail()

    await attribute.softDelete()
    logger.info('attribute deleted', { attributeId })

    await Promise.all(attribute.values.map((av) => av.softDelete()))
    logger.info('attribute values soft deleted for attribute', { attributeId })
    return true
  }
}
