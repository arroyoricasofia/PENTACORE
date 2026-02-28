import { VariationCreateRequest, VariationSetPriceRequest } from '@pentacore/validators'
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
import ProductImage from '#models/product_image'

@inject()
export default class VariationsService {
  constructor(protected productImages: ProductImagesService) {}

  async createVariation(productId: number, request: VariationCreateRequest) {
    logger.info(`Creating variation for product ${productId} with data: ${JSON.stringify(request)}`)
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
      const sku = this.generateSku(product.slug, validatedAttributeValues)

      logger.info('creating variation object')
      const variation = await product.related('variations').create(
        {
          sku,
        },
        { client: trx }
      )

      if (attributePairs.length > 0) {
        const attributeValueIds = attributePairs.map((p) => p.attributeValueId)
        await variation.related('attributeValues').attach(attributeValueIds, trx)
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

  async updateVariation(productId: number, variationId: number, request: VariationUpdateRequest) {
    logger.info(`Updating variation ${variationId} with data: ${JSON.stringify(request)}`)
    const variation = await Variation.findOrFail(variationId)

    await this.verifyProduct(productId, variation)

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

  async deleteVariation(productId: number, variationId: number) {
    logger.info(`Deleting variation ${variationId}`)
    const variation = await Variation.findOrFail(variationId)

    await this.verifyProduct(productId, variation)

    await variation.softDelete()

    logger.info(`Variation deleted successfully`, { variationId })
    return { message: 'Variation deleted successfully' }
  }

  async restoreVariation(productId: number, variationId: number) {
    logger.info(`Restoring variation ${variationId}`)
    const variation = await Variation.findOrFail(variationId)

    await this.verifyProduct(productId, variation)

    await variation.restore()

    logger.info(`Variation restored successfully`, { variationId })
    return { message: 'Variation restored successfully' }
  }

  async getVariation(productId: number, variationId: number, includeDeleted = false) {
    const variation = await Variation.query()
      .where('id', variationId)
      .if(!includeDeleted, (query) => query.whereNull('deleted_at'))
      .preload('product')
      .firstOrFail()

    await this.verifyProduct(productId, variation)
    return variation
  }

  async setImage(productId: number, variationId: number, imageId: number) {
    logger.info(`Setting image ${imageId} for variation ${variationId}`)
    const variation = await Variation.findOrFail(variationId)

    await this.verifyProduct(productId, variation)

    if (variation.imageId === imageId) {
      logger.warn(`Variation ${variationId} already has image ${imageId} set`)
      throw new Error('Variation already has this image set')
    }

    const image = await ProductImage.findOrFail(imageId)

    if (image.productId !== variation.productId) {
      logger.warn(
        `Image ${imageId} does not belong to the same product as variation ${variationId}`
      )
      throw new Error('Image does not belong to the same product as the variation')
    }
  }

  async setPrice(productId: number, variationId: number, request: VariationSetPriceRequest) {
    logger.info(`Setting price for variation ${variationId} with data: ${JSON.stringify(request)}`)
    const variation = await Variation.findOrFail(variationId)

    await this.verifyProduct(productId, variation)

    variation.merge({
      price: request.price !== undefined ? request.price : variation.price,
      srp: request.srp !== undefined ? request.srp : variation.srp,
    })

    await variation.save()

    logger.info(`Variation price updated successfully`, { variationId })
    return { message: 'Variation price updated successfully' }
  }

  async toggleAvailability(productId: number, variationId: number) {
    const variation = await Variation.findOrFail(variationId)
    logger.info(`Toggling availability for variation ${variationId} to ${!variation.isAvailable}`)

    await this.verifyProduct(productId, variation)

    variation.isAvailable = !variation.isAvailable
    await variation.save()

    logger.info(`Variation availability updated successfully`, {
      variationId,
      isAvailable: variation.isAvailable,
    })
    return { message: 'Variation availability updated successfully' }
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

  private async verifyProduct(productId: number, variation: Variation) {
    if (variation.productId !== productId) {
      logger.error('Variation does not belong to the specified product', {
        variationId: variation.id,
        productId,
      })
      throw new Error('Variation does not belong to the specified product')
    }
  }
}
