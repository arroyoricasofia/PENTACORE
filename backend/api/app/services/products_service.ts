import logger from '@adonisjs/core/services/logger'
import {
  ProductIndexParams,
  ProductUpdateBasicInfoRequest,
  ProductCreateRequest,
} from '@pentacore/validators'
import Category from '#models/category'
import SubCategory from '#models/sub_category'
import db from '@adonisjs/lucid/services/db'
import AttributeValue from '#models/attribute_value'
import Product from '#models/product'
import VariationsService from '#services/variations_service'
import { inject } from '@adonisjs/core'
import Variation from '#models/variation'
import { normalize } from '@pentacore/utils'
import StocksService from '#services/stocks_service'
import Warehouse from '#models/warehouse'
import DOMPurify from 'isomorphic-dompurify'

@inject()
export default class ProductsService {
  constructor(
    protected variationsService: VariationsService,
    protected stocks: StocksService
  ) {}

  async createProduct(request: ProductCreateRequest) {
    logger.info('creating product', request.name)
    const category = await Category.findOrFail(request.categoryId)

    const trx = await db.transaction()

    const variations = request.variations ?? []

    logger.info('verifying variation attributes')
    const allAttributePairs = variations.flatMap((variation) =>
      variation.attributes.flatMap((record) =>
        Object.entries(record).map(([attrId, valueId]) => ({
          attributeId: Number(attrId),
          attributeValueId: Number(valueId),
        }))
      )
    )

    const attributeValuesMap = new Map<number, AttributeValue>()

    if (allAttributePairs.length > 0) {
      const allAttributeValueIds = [...new Set(allAttributePairs.map((p) => p.attributeValueId))]
      const validValues = await AttributeValue.query({ client: trx })
        .whereIn('id', allAttributeValueIds)
        .preload('attribute')

      const validValueMap = new Map(validValues.map((v) => [`${v.id}-${v.attributeId}`, v]))

      // check if attributes belong to category and subcategory
      if (request.subCategoryId) {
        await SubCategory.query()
          .where('id', request.subCategoryId)
          .where('categoryId', category.id)
          .firstOrFail()
      }

      const attributes = await category
        .related('attributes')
        .query()
        .select('id')
        .then((ids) => ids.map(Number))
      const validAttributeIds = new Set(attributes)

      for (const pair of allAttributePairs) {
        if (!validAttributeIds.has(pair.attributeId)) {
          logger.error('Invalid attribute for category', { pair })
          await trx.rollback()
          throw new Error(`Invalid attribute: ${pair.attributeId} for category: ${category.id}`)
        }
      }

      for (const pair of allAttributePairs) {
        const key = `${pair.attributeValueId}-${pair.attributeId}`
        if (!validValueMap.has(key)) {
          logger.error('Invalid attribute value for variation', { pair })
          await trx.rollback()
          throw new Error(
            `Invalid attribute value: ${pair.attributeValueId} for attribute: ${pair.attributeId}`
          )
        }
      }

      for (const av of validValues) {
        attributeValuesMap.set(av.id, av)
      }
    }

    const warehouseIds = await Warehouse.query({ client: trx })
      .select('id')
      .then((warehouses) => warehouses.map((w) => w.id))

    try {
      const product = await category.related('products').create(
        {
          name: request.name,
          description: request.description,
          subCategoryId: request.subCategoryId,
          slug: normalize(request.name),
        },
        { client: trx }
      )
      logger.info('Product created successfully', { productId: product.id })

      // Create variations, resolving each variation's image URL to a ProductImage ID
      const variationPromises = variations.map(async (variation) => {
        const attributePairs = variation.attributes.flatMap((record) =>
          Object.entries(record).map(([attrId, valueId]) => ({
            attributeId: Number(attrId),
            attributeValueId: Number(valueId),
          }))
        )

        const variationAttributeValues = attributePairs
          .map((p) => attributeValuesMap.get(p.attributeValueId))
          .filter((av): av is AttributeValue => av !== undefined)

        const sku = this.variationsService.generateSku(product.slug, variationAttributeValues)

        const newVariation = await product.related('variations').create(
          {
            sku,
          },
          { client: trx }
        )

        logger.info('created variation and assigning attribute values', attributePairs)
        if (attributePairs.length > 0) {
          const attributeValueIds = attributePairs.map((p) => p.attributeValueId)
          await newVariation.related('attributeValues').attach(attributeValueIds, trx)
        }

        logger.info('creating stock objects for variation', newVariation.id)
        await newVariation.useTransaction(trx).related('warehouseStocks').attach(warehouseIds)
        return newVariation
      })

      await Promise.all(variationPromises)

      await trx.commit()
      return product.serialize()
    } catch (error) {
      logger.error('Error creating product', { error: error.message })
      await trx.rollback()
      throw error
    }
  }

  async productsIndex(request: ProductIndexParams) {
    logger.info('fetching products by category', { request })

    const query = Product.query()
      .withScopes((scopes) => scopes.ignoreDeleted())
      .whereHas('category', (categoryQuery) => {
        categoryQuery.withScopes((scopes) => scopes.ignoreDeleted())
      })
      .preload('subCategory')
      .preload('category')
      .preload('defaultVariation')
      .preload('thumbnail')
      .withCount('variations', (variationsCount) => {
        variationsCount.as('variationsCount')
      })

    if (request.category) {
      const category = await Category.query().where('slug', request.category).firstOrFail()

      if (category) {
        query.where('categoryId', category.id)
      }
    }

    if (request.exceptProducts && request.exceptProducts.length > 0) {
      query.whereNotIn('id', request.exceptProducts)
    }

    if (request.subCategory) {
      const subCategory = await SubCategory.query().where('slug', request.subCategory).firstOrFail()

      if (subCategory) {
        query.where('subCategoryId', subCategory.id)
      }
    }

    if (request.status && request.status.length > 0) {
      query.whereHas('variations', (vQuery) => {
        vQuery.withScopes((s) => s.ignoreDeleted())
        vQuery.where((statusQuery) => {
          for (const status of request.status!) {
            if (status === 'available') {
              statusQuery.orWhere((q) => q.where('isAvailable', true).where('forReview', false))
            } else if (status === 'for review') {
              statusQuery.orWhere('forReview', true)
            } else if (status === 'unavailable') {
              statusQuery.orWhere((q) => q.where('isAvailable', false).where('forReview', false))
            }
          }
        })
      })
    }

    if (request.query) {
      const searchTerm = `%${request.query}%`
      query.where((searchQuery) => {
        searchQuery.whereILike('name', searchTerm).orWhereHas('subCategory', (subQuery) => {
          subQuery.whereILike('name', searchTerm)
        })
      })

      query.orderByRaw(
        `
        CASE
          WHEN name ILIKE ? THEN 0
          ELSE 1
        END ASC
      `,
        [searchTerm]
      )
    }

    query.orderBy('name', 'desc')

    const products = await query.paginate(request.page ?? 1, 10)

    logger.info('Products fetched successfully', { count: products.total })
    return products.serialize()
  }

  async getProduct(id: number | string, includeInactiveVariations: boolean = false) {
    logger.info('fetching product', { id })

    let product
    if (typeof id === 'string') {
      product = await Product.query()
        .where('slug', id)
        .preload('images', (query) => query.orderBy('order', 'asc'))
        .preload('variations', (query) => {
          if (!includeInactiveVariations) {
            query.withScopes((s) => s.ignoreUnavailable())
          }
          query.preload('attributeValues', (attributeQuery) => {
            attributeQuery.preload('attribute')
          })
        })
        .firstOrFail()
    } else {
      product = await Product.query()
        .where('id', id)
        .preload('images', (query) => query.orderBy('order', 'asc'))
        .preload('variations', (query) => {
          if (!includeInactiveVariations) {
            query.withScopes((s) => s.ignoreUnavailable())
          }
          query.preload('attributeValues', (attributeQuery) => {
            attributeQuery.preload('attribute')
          })
        })
        .firstOrFail()
    }

    logger.info('Product fetched successfully', { id })
    return product.serialize()
  }

  async updateBasicInfo(productId: number, request: ProductUpdateBasicInfoRequest) {
    logger.info('updating product basic info', { productId: productId })

    const product = await Product.query()
      .withScopes((scopes) => scopes.ignoreDeleted())
      .where('id', productId)
      .firstOrFail()

    if (request.subCategoryId) {
      await SubCategory.query()
        .where('id', request.subCategoryId)
        .where('categoryId', product.categoryId)
        .firstOrFail()
    }

    product.merge({
      ...(request.name && { name: request.name, slug: normalize(request.name) }),
      ...(request.subCategoryId && { subCategoryId: request.subCategoryId }),
    })

    await product.save()

    logger.info('Product basic info updated successfully', { productId: product.id })
    return product.serialize()
  }

  async deleteProduct(productId: number) {
    logger.info('deleting product', { productId })

    const product = await Product.query()
      .where('id', productId)
      .andWhereNull('deleted_at')
      .firstOrFail()

    await product.softDelete()

    logger.info('Product deleted successfully', { productId })
    return { message: 'Product deleted successfully' }
  }

  async restoreProduct(productId: number) {
    logger.info('restoring product', { productId })

    const product = await Product.query()
      .where('id', productId)
      .andWhereNotNull('deleted_at')
      .firstOrFail()

    await product.restore()

    logger.info('Product restored successfully', { productId })
    return { message: 'Product restored successfully' }
  }

  async updateAssociatedVariation(productId: number, variationId: number | null) {
    logger.info('updating associated variation for product', { productId, variationId })

    const product = await Product.query().where('id', productId).firstOrFail()

    if (variationId) {
      const variation = await Variation.query().where('id', variationId).firstOrFail()

      if (variation.productId === product.id) {
        throw new Error(
          'Associated variation must belong to a different product, not the product itself'
        )
      }

      await product.related('associatedVariation').associate(variation)
    } else {
      product.associatedVariationId = null
      await product.save()
    }
  }

  async updateDefaultVariation(productId: number, variationId: number) {
    logger.info('updating default variation for product', { productId, variationId })

    const product = await Product.query().where('id', productId).firstOrFail()
    const variation = await Variation.query().where('id', variationId).firstOrFail()

    if (variation.productId !== product.id) {
      throw new Error('Default variation must belong to the same product')
    }

    await product.related('defaultVariation').associate(variation)
  }

  async updateProductDescription(productId: number, description: string) {
    logger.info('updating product description', { productId })

    const product = await Product.query().where('id', productId).firstOrFail()
    product.description = DOMPurify.sanitize(description)
    await product.save()

    logger.info('Product description updated successfully', { productId })
  }
}
