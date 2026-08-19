import { VariationCreateRequest, VariationSetPriceRequest } from '@pentacore/validators'
import {
  WarehouseAvailabilityStatus,
  WarehouseItemStatus,
  ProductType,
  CustomerProductDiscountStatus,
} from '@pentacore/models'
import logger from '@adonisjs/core/services/logger'
import Product from '#models/product'
import { inject } from '@adonisjs/core'
import Attribute from '#models/attribute'
import AttributeValue from '#models/attribute_value'
import db from '@adonisjs/lucid/services/db'
import { TransactionClientContract } from '@adonisjs/lucid/types/database'
import Variation from '#models/variation'
import { VariationUpdateRequest } from '@pentacore/validators/variation/variation_update_request.validator.js'
import Warehouse from '#models/warehouse'
import WarehouseStock from '#models/warehouse_stock'
import File from '#models/file'
import BusinessException from '#exceptions/business_exception'
import AuditService from '#services/audit_service'
import type User from '#models/user'
import type { HttpContext } from '@adonisjs/core/http'

@inject()
export default class VariationsService {
  constructor(protected audit: AuditService) {}

  async getVariations(productId: number) {
    logger.info(`Fetching variations for product ${productId}`)
    const product = await Product.findOrFail(productId)
    const variations = await product
      .related('variations')
      .query()
      .select('id', 'name', 'sku', 'srp', 'isAvailable', 'imageId', 'forReview')
      .preload('attributeValues', (avQuery) => {
        avQuery.select('id', 'value', 'attributeId')
      })
      .preload('image', (imgQuery) => {
        imgQuery.select('id', 'url')
      })
      .preload('stocks')
      .preload('prices')

    logger.info(`Fetched ${variations.length} variations for product ${productId}`)
    return variations
  }

  async createVariation(productId: number, request: VariationCreateRequest) {
    logger.info(`Creating variation for product ${productId} with data: ${JSON.stringify(request)}`)
    const product = await Product.findOrFail(productId)

    logger.info('verifying attribute values')
    const validatedAttributeValues = await this.verifyAttributeValues(request, product.categoryId)

    const trx = await db.transaction()

    try {
      const variationDetails = this.generateSku(product, validatedAttributeValues)

      logger.info('creating variation object')
      const variation = await product.related('variations').create(
        {
          name: variationDetails.name,
          sku: variationDetails.sku,
        },
        { client: trx }
      )

      if (request.length > 0) {
        await variation.related('attributeValues').attach(request, trx)
      }

      logger.info('Fetching warehouse IDs to attach to new variation', { productId })
      const warehouseIds = await Warehouse.query({ client: trx })
        .select('id')
        .then((warehouses) => warehouses.map((w) => w.id))

      // Slow-moving items are managed manually and should be immediately visible.
      // Fast-moving items stay inactive until their first good stock receipt (auto-activated by StocksService).
      const isSlowMoving = product.type === ProductType.SLOW
      if (isSlowMoving) {
        const pivotData = Object.fromEntries(warehouseIds.map((id) => [id, { is_active: true }]))
        await variation.useTransaction(trx).related('warehouseStocks').attach(pivotData)
      } else {
        await variation.useTransaction(trx).related('warehouseStocks').attach(warehouseIds)
      }

      await trx.commit()
      logger.info(`Variation created successfully for product ${productId}`, {
        variationId: variation.id,
      })
      await variation.load('attributeValues')
      return variation
    } catch (error) {
      await trx.rollback()
      logger.error('Error creating variation', {
        error: error instanceof Error ? error.message : String(error),
      })
      throw error
    }
  }

  async updateVariation(productId: number, variationId: number, request: VariationUpdateRequest) {
    logger.info(`Updating variation ${variationId} with data: ${JSON.stringify(request)}`)
    const variation = await Variation.findOrFail(variationId)

    await this.verifyProduct(productId, variation)

    const product = await Product.findOrFail(productId)
    const trx = await db.transaction()

    try {
      if (request.attributes && request.attributes.length > 0) {
        const validatedValues = await this.verifyAttributeValues(
          request.attributes,
          product.categoryId,
          trx
        )

        const variationDetails = this.generateSku(product, validatedValues)

        variation.useTransaction(trx).name = variationDetails.name || variation.name
        await variation.related('attributeValues').sync(request.attributes, true, trx)
      }

      await variation.useTransaction(trx).save()
      await trx.commit()

      logger.info(`Variation updated successfully`, { variationId: variation.id })
      await variation.load('attributeValues')
      return variation
    } catch (error) {
      await trx.rollback()
      logger.error('Error updating variation', {
        error: error instanceof Error ? error.message : String(error),
      })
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
      .preload('product', (productQuery) => {
        productQuery.preload('category')
      })
      .firstOrFail()

    await this.verifyProduct(productId, variation)
    return variation
  }

  async setImage(productId: number, variationId: number, imageId: string) {
    logger.info(`Setting image ${imageId} for variation ${variationId}`)
    const variation = await Variation.findOrFail(variationId)

    await this.verifyProduct(productId, variation)

    if (variation.imageId === imageId) {
      logger.warn(`Variation ${variationId} already has image ${imageId} set`)
      throw new BusinessException('Variation already has this image set', { status: 400 })
    }

    const image = await File.findOrFail(imageId)

    if (
      image.resourceType !== 'product' ||
      String(image.resourceId) !== String(variation.productId)
    ) {
      logger.warn(
        `Image ${imageId} does not belong to the same product as variation ${variationId}`
      )
      throw new BusinessException('Image does not belong to the same product as the variation', {
        status: 400,
      })
    }

    variation.imageId = image.id
    await variation.save()

    logger.info(`Image ${imageId} set for variation ${variationId} successfully`)
    return { message: 'Image set for variation successfully' }
  }

  async removeImage(productId: number, variationId: number) {
    logger.info(`Removing image from variation ${variationId}`)
    const variation = await Variation.findOrFail(variationId)

    await this.verifyProduct(productId, variation)

    if (!variation.imageId) {
      logger.warn(`Variation ${variationId} does not have an image to remove`)
      throw new BusinessException('Variation does not have an image to remove', { status: 400 })
    }

    variation.imageId = null
    await variation.save()

    logger.info(`Image removed from variation ${variationId} successfully`)
    return { message: 'Image removed from variation successfully' }
  }

  async setPrice(
    productId: number,
    variationId: number,
    request: VariationSetPriceRequest,
    actor?: User,
    ctx?: HttpContext
  ) {
    logger.info(`Setting price for variation ${variationId} with data: ${JSON.stringify(request)}`)
    const variation = await Variation.findOrFail(variationId)

    await this.verifyProduct(productId, variation)
    const oldValues = variation.toJSON()

    variation.merge({
      srp: request.srp !== undefined ? request.srp : variation.srp,
    })

    await variation.save()

    logger.info(`Variation price updated successfully`, { variationId })

    if (actor) {
      await this.audit.log(actor, {
        event: 'variation.price_updated',
        auditableType: 'Variation',
        auditableId: variation.id.toString(),
        oldValues,
        newValues: variation.toJSON(),
        ctx,
      })
    }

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

  async verifyAttributeValues(
    attributeValueIds: number[],
    categoryId: number,
    trx?: TransactionClientContract
  ): Promise<AttributeValue[]> {
    const attrQuery = trx ? Attribute.query({ client: trx }) : Attribute.query()
    const requiredCount = await attrQuery
      .where('categoryId', categoryId)
      .count('* as total')
      .first()
      .then((row) => Number(row?.$extras.total ?? 0))

    if (attributeValueIds.length === 0) {
      if (requiredCount > 0) {
        logger.error('Not all category attributes are covered', {
          provided: 0,
          required: requiredCount,
          categoryId,
        })
        throw new BusinessException('Not all category attributes are covered', { status: 400 })
      }
      return []
    }

    // Deduplicate incoming IDs
    const uniqueIds = [...new Set(attributeValueIds)]

    const avQuery = trx ? AttributeValue.query({ client: trx }) : AttributeValue.query()
    const values = await avQuery.whereIn('id', uniqueIds).preload('attribute')

    // All resolved — no unknown IDs
    if (values.length !== uniqueIds.length) {
      const foundIds = new Set(values.map((v) => v.id))
      const missing = uniqueIds.filter((id) => !foundIds.has(id))
      logger.error('Unknown attribute value IDs', { missing })
      throw new BusinessException(`Unknown attribute value IDs: ${missing.join(', ')}`, {
        status: 400,
      })
    }

    // All values belong to an attribute under the product's category
    const wrongCategory = values.filter((v) => v.attribute.categoryId !== categoryId)
    if (wrongCategory.length > 0) {
      logger.error('Attribute values do not belong to the product category', {
        ids: wrongCategory.map((v) => v.id),
        categoryId,
      })
      throw new BusinessException(
        `Attribute values do not belong to the product's category: ${wrongCategory.map((v) => v.id).join(', ')}`,
        { status: 400 }
      )
    }

    // Only one value per attribute
    const seenAttributeIds = new Set<number>()
    for (const v of values) {
      if (seenAttributeIds.has(v.attributeId)) {
        logger.error('Multiple values provided for the same attribute', {
          attributeId: v.attributeId,
        })
        throw new BusinessException(`Multiple values provided for attribute ${v.attributeId}`, {
          status: 400,
        })
      }
      seenAttributeIds.add(v.attributeId)
    }

    // All category attributes are covered
    if (values.length !== requiredCount) {
      logger.error('Not all category attributes are covered', {
        provided: values.length,
        required: requiredCount,
        categoryId,
      })
      throw new BusinessException(
        `Expected ${requiredCount} attribute values for this category, but got ${values.length}`,
        { status: 400 }
      )
    }

    return values
  }

  generateSku(product: Product, attributeValues: AttributeValue[]): { sku: string; name: string } {
    if (attributeValues.length === 0) {
      return { sku: product.slug, name: product.name }
    }

    attributeValues.sort((a, b) => a.attributeId - b.attributeId)

    const attributePart = attributeValues
      .map((av) => `${av.attribute.name}-${av.value}`)
      .join('-')
      .toLowerCase()
      .replace(/\s+/g, '-')

    const name = `${product.name} - ${attributeValues.map((av) => av.value).join(', ')}`

    return { sku: `${product.slug}-${attributePart}`, name: name }
  }

  private async verifyProduct(productId: number, variation: Variation) {
    if (variation.productId !== productId) {
      logger.error('Variation does not belong to the specified product', {
        variationId: variation.id,
        productId,
      })
      throw new BusinessException('Variation does not belong to the specified product', {
        status: 400,
      })
    }
  }

  async getStocks(ids: number[], includeInactive: boolean = false, customerId?: string) {
    logger.info(`Fetching stocks for variations: ${ids.join(', ')}`)
    const query = Variation.query()
      .whereIn('id', ids)
      .preload('product', (productQuery) => {
        productQuery.preload('category')
      })
      .preload('prices', (pq) => {
        pq.preload('warehouse', (wq) => wq.select('id', 'name', 'is_default'))
      })
      .preload('stocks', (stocksQuery) => {
        stocksQuery.preload('warehouse', (warehouseQuery) => {
          if (!includeInactive) {
            warehouseQuery.where('is_active', true)
          }
          warehouseQuery.preload('address')
        })
      })

    if (customerId) {
      query.preload('customerProductDiscounts', (cdq) => {
        cdq
          .where('user_id', customerId)
          .whereIn('status', [
            CustomerProductDiscountStatus.APPROVED,
            CustomerProductDiscountStatus.PENDING_ADJUSTMENT,
          ])
      })
    }

    return query
  }

  async getPickupAvailability(requirements: { variationId: number; quantity: number }[]) {
    logger.info(`Checking pickup availability for ${requirements.length} variations`)
    const variationIds = requirements.map((r) => r.variationId)

    // Fetch all active warehouses
    const warehouses = await Warehouse.query().where('isActive', true).preload('address')

    // Fetch ALL stock records for these variations across all active warehouses
    // We need even isActive=false rows to detect "not carried" vs "out of stock"
    const allStocks = await WarehouseStock.query()
      .whereIn(
        'warehouse_id',
        warehouses.map((w) => w.id)
      )
      .whereIn('variation_id', variationIds)

    return warehouses.map((warehouse) => {
      const itemDetails: {
        variationId: number
        quantity: number
        available: number
        itemStatus: WarehouseItemStatus
      }[] = []

      let warehouseStatus: WarehouseAvailabilityStatus

      let fullyStocked = true
      let hasAnyAvailable = false
      let hasNotCarried = false
      let hasOutOfStock = false

      requirements.forEach((req) => {
        const stock = allStocks.find(
          (s) => s.warehouseId === warehouse.id && s.variationId === req.variationId
        )

        // No stock record at all → item was never assigned to this warehouse
        if (!stock || !stock.isActive) {
          itemDetails.push({
            variationId: req.variationId,
            quantity: req.quantity,
            available: 0,
            itemStatus: WarehouseItemStatus.NOT_CARRIED,
          })
          fullyStocked = false
          hasNotCarried = true
          return
        }

        const available = Math.max(0, (stock.good || 0) - (stock.reserved || 0))

        if (available >= req.quantity) {
          itemDetails.push({
            variationId: req.variationId,
            quantity: req.quantity,
            available,
            itemStatus: WarehouseItemStatus.AVAILABLE,
          })
          hasAnyAvailable = true
        } else {
          itemDetails.push({
            variationId: req.variationId,
            quantity: req.quantity,
            available,
            itemStatus: WarehouseItemStatus.OUT_OF_STOCK,
          })
          fullyStocked = false
          if (available > 0) hasAnyAvailable = true
          hasOutOfStock = true
        }
      })

      if (fullyStocked) {
        warehouseStatus = WarehouseAvailabilityStatus.FULL
      } else if (!hasAnyAvailable && !hasNotCarried && hasOutOfStock) {
        // Everything is assigned but all out of stock → pure backorder case
        warehouseStatus = WarehouseAvailabilityStatus.PARTIAL_BACKORDER
      } else if (hasNotCarried && !hasOutOfStock && !hasAnyAvailable) {
        // Nothing is stocked AND items are not carried at all → not available
        warehouseStatus = WarehouseAvailabilityStatus.NONE
      } else if (hasNotCarried) {
        // Mix of available + not-carried items
        warehouseStatus = WarehouseAvailabilityStatus.PARTIAL_NOT_CARRIED
      } else {
        // Mix of available + out-of-stock but all items are assigned
        warehouseStatus = WarehouseAvailabilityStatus.PARTIAL_BACKORDER
      }

      return {
        warehouse,
        status: warehouseStatus,
        itemDetails,
      }
    })
  }
}
