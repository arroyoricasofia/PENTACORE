import logger from '@adonisjs/core/services/logger'
import AttributeValue from '#models/attribute_value'

export default class AttributeValuesService {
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

  async createAttributeValues(attributeId: number, values: string[]) {
    logger.info('creating attribute values', { attributeId, values })

    const attributeValuesData = values.map((value) => ({
      attributeId,
      value,
    }))

    const attributes = await AttributeValue.createMany(attributeValuesData)
    logger.info('attribute values created', { attributeId, values })
    return attributes
  }

  async updateAttributeValue(id: number, newValue: string) {
    logger.info('updating attribute value', { id, newValue })

    const attributeValue = await AttributeValue.findOrFail(id)
    attributeValue.value = newValue
    await attributeValue.save()

    logger.info('attribute value updated', { attributeValue })
    return attributeValue
  }

  async removeAttributeValue(id: number) {
    logger.info('removing attribute value', { id })

    const attributeValue = await AttributeValue.findOrFail(id)
    if (!attributeValue) {
      logger.error('attribute value does not exist')
      throw new Error('Attribute value does not exist')
    }

    await attributeValue.softDelete()
    logger.info('attribute value removed', { id })
    return true
  }
}
