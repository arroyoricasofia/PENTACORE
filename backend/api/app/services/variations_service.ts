import { VariationCreateRequest } from '@pentacore/validators'
import logger from '@adonisjs/core/services/logger'
import Product from '#models/product'
import { inject } from '@adonisjs/core'
import AttributeValue from '#models/attribute_value'
import db from '@adonisjs/lucid/services/db'
import { TransactionClientContract } from '@adonisjs/lucid/types/database'
import Variation from '#models/variation'
import ProductImagesService from '#services/product_images_service'
import { VariationUpdateRequest } from '@pentacore/validators/variation/variation_update_request.validator.js'
import Warehouse from '#models/warehouse'

@inject()
export default class VariationsService {
  constructor(protected productImages: ProductImagesService) {}

  async createVariation(productId: number, request: VariationCreateRequest, imageUrl?: string) {
    logger.info(
      `Creating variation for product ${productId} with data: ${JSON.stringify(request)} and imageUrl: ${imageUrl}`
    )
    const product = await Product.findOrFail(productId)

    logger.info('verifying attribute pairs')
    const attributePairs = request.attributes.flatMap((record) =>
      Object.entries(record).map(([attrId, valueId]) => ({
        attributeId: Number(attrId),
        attributeValueId: Number(valueId),
      }))
    )

    const validatedAttributeValues = await this.verifyAttributePairs(attributePairs)

    const trx = await db.transaction()

    logger.info('creating / verifying image')
    try {
      if (!imageUrl && !request.image) {
        logger.warn(`No image provided for variation of product ${productId}`)
      }

      let image: number | null = request.image || null
      if (imageUrl) {
        const img = await this.productImages.addImage(product.id, imageUrl)
        image = img.id
      }

      const sku = this.generateSku(product.slug, validatedAttributeValues)

      logger.info('creating variation object')
      const variation = await product.related('variations').create(
        {
          price: request.price,
          imageId: image,
          sku,
        },
        { client: trx }
      )

      if (attributePairs.length > 0) {
        const attributeValueIds = attributePairs.map((p) => p.attributeValueId)
        await variation.related('attributeValues').attach(attributeValueIds, trx)
      }

      if (request.isDefault) {
        await product.useTransaction(trx).related('defaultVariation').associate(variation)
      }

      logger.info('Fetching warehouse IDs to attach to new variation', { productId })
      const warehouseIds = await Warehouse.query({ client: trx })
        .select('id')
        .then((warehouses) => warehouses.map((w) => w.id))

      await variation.useTransaction(trx).related('warehouseStocks').attach(warehouseIds)

      await trx.commit()
      logger.info(`Variation created successfully for product ${productId}`, {
        variationId: variation.id,
      })
      return variation
    } catch (error) {
      await trx.rollback()
      logger.error('Error creating variation', { error: error.message })
      throw error
    }
  }

  async updateVariation(variationId: number, request: VariationUpdateRequest, imageUrl?: string) {
    logger.info(`Updating variation ${variationId} with data: ${JSON.stringify(request)}`)

    const variation = await this.getVariation(variationId)
    const product = variation.product

    const trx = await db.transaction()

    try {
      if (request.attributes && request.attributes.length > 0) {
        const attributePairs = request.attributes.flatMap((record) =>
          Object.entries(record).map(([attrId, valueId]) => ({
            attributeId: Number(attrId),
            attributeValueId: Number(valueId),
          }))
        )

        const attributeValueIds = attributePairs.map((p) => p.attributeValueId)
        await variation.related('attributeValues').sync(attributeValueIds, true, trx)
      }

      if (imageUrl) {
        const img = await this.productImages.addImage(product.id, imageUrl)
        variation.imageId = img.id
      } else if (request.image !== undefined) {
        variation.useTransaction(trx).imageId = request.image
      }

      if (request.price !== undefined) {
        variation.useTransaction(trx).price = request.price
      }

      if (request.srp) {
        variation.useTransaction(trx).srp = request.srp
      }

      if (request.isDefault) {
        await product.useTransaction(trx).related('defaultVariation').associate(variation)
      }

      await variation.useTransaction(trx).save()
      await trx.commit()

      logger.info(`Variation updated successfully`, { variationId: variation.id })
      return variation
    } catch (error) {
      await trx.rollback()
      logger.error('Error updating variation', { error: error.message })
      throw error
    }
  }

  async deleteVariation(variationId: number) {
    logger.info(`Deleting variation ${variationId}`)

    const variation = await Variation.findOrFail(variationId)

    await variation.softDelete()

    logger.info(`Variation deleted successfully`, { variationId })
    return { message: 'Variation deleted successfully' }
  }

  async restoreVariation(variationId: number) {
    logger.info(`Restoring variation ${variationId}`)

    const variation = await Variation.findOrFail(variationId)

    await variation.restore()

    logger.info(`Variation restored successfully`, { variationId })
    return { message: 'Variation restored successfully' }
  }

  async getVariation(variationId: number, includeDeleted = false) {
    return await Variation.query()
      .where('id', variationId)
      .if(!includeDeleted, (query) => query.whereNull('deleted_at'))
      .preload('product')
      .firstOrFail()
  }

  async verifyAttributePairs(
    pairs: { attributeId: number; attributeValueId: number }[],
    trx?: TransactionClientContract
  ): Promise<AttributeValue[]> {
    if (pairs.length === 0) return []

    const allAttributeValueIds = [...new Set(pairs.map((p) => p.attributeValueId))]
    const query = trx ? AttributeValue.query({ client: trx }) : AttributeValue.query()
    const validValues = await query.whereIn('id', allAttributeValueIds).preload('attribute')

    const validValueMap = new Map(validValues.map((v) => [`${v.id}-${v.attributeId}`, v]))

    for (const pair of pairs) {
      const key = `${pair.attributeValueId}-${pair.attributeId}`
      if (!validValueMap.has(key)) {
        logger.error('Invalid attribute value for variation', { pair })
        throw new Error(
          `Invalid attribute value: ${pair.attributeValueId} for attribute: ${pair.attributeId}`
        )
      }
    }

    return validValues
  }

  generateSku(productSlug: string, attributeValues: AttributeValue[]): string {
    if (attributeValues.length === 0) {
      return productSlug
    }

    const attributePart = attributeValues
      .map((av) => `${av.attribute.name}-${av.value}`)
      .join('-')
      .toLowerCase()
      .replace(/\s+/g, '-')

    return `${productSlug}-${attributePart}`
  }
}
