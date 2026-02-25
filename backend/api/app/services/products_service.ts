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
import ProductImage from '#models/product_image'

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

    if (
      request.thumbnailIndex &&
      (request.thumbnailIndex < 0 || request.thumbnailIndex >= request.images.length)
    ) {
      await trx.rollback()
      throw new Error(`Invalid thumbnail index: ${request.thumbnailIndex}`)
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

      logger.info('assigning images to product', { count: request.images.length })
      const imageUrlToRecord = new Map<string, ProductImage>()

      await Promise.all(
        request.images.map(async (url, index) => {
          const productImage = await product.related('images').create(
            {
              order: index,
              imageUrl: url,
            },
            { client: trx }
          )
          imageUrlToRecord.set(url, productImage)
          return productImage
        })
      )

      const thumbnailIndex = request.thumbnailIndex ?? 0
      const thumbnailUrl = request.images[thumbnailIndex]
      const thumbnailImage = thumbnailUrl ? imageUrlToRecord.get(thumbnailUrl) : null

      if (thumbnailImage) {
        product.merge({ thumbnailImageId: thumbnailImage.id })
        await product.useTransaction(trx).save()
      }

      // Create variations, resolving each variation's image URL to a ProductImage ID
      const variationPromises = variations.map(async (variation) => {
        if (variation.image && !imageUrlToRecord.has(variation.image)) {
          await trx.rollback()
          throw new Error(`Variation image URL not found in imageConfigs: ${variation.image}`)
        }

        const variationImage = variation.image
          ? (imageUrlToRecord.get(variation.image) ?? null)
          : null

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
            price: variation.price,
            imageId: variationImage?.id ?? null,
            srp: variation.srp,
            isAvailable: variation.isAvailable,
            sku,
          },
          { client: trx }
        )

        logger.info('created variation and assigning attribute values', attributePairs)
        if (attributePairs.length > 0) {
          const attributeValueIds = attributePairs.map((p) => p.attributeValueId)
          await newVariation.related('attributeValues').attach(attributeValueIds, trx)
        }

        if (variation.isDefault) {
          await product.useTransaction(trx).related('defaultVariation').associate(newVariation)
        }

        logger.info('creating stock objects for variation', newVariation.id)
        await newVariation.useTransaction(trx).related('warehouseStocks').attach(warehouseIds)
        return newVariation
      })

      if (request.associatedVariationId) {
        const associatedVariation = await Variation.query({ client: trx })
          .where('id', request.associatedVariationId)
          .firstOrFail()

        await product
          .useTransaction(trx)
          .related('associatedVariation')
          .associate(associatedVariation)
      }

      await Promise.all(variationPromises)

      await trx.commit()
      return product.serialize()
    } catch (error) {
      logger.error('Error creating product', { error: error.message })
      await trx.rollback()
      throw error
    }
  }

  async getProducts(request: ProductIndexParams) {
    logger.info('fetching products by category', { request })

    const query = Product.query()
      .withScopes((scopes) => scopes.ignoreDeleted())
      .whereHas('category', (categoryQuery) => {
        categoryQuery.withScopes((scopes) => scopes.ignoreDeleted())
      })
      .preload('subCategory')
      .preload('category')
      .preload('variations', (vQuery) => vQuery.withScopes((s) => s.ignoreDeleted()))
      .preload('defaultVariation')
      .preload('thumbnail')
      .withCount('variations')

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
      const subCategory = await SubCategory.query()
        .where('id', Number(request.subCategory) || 0)
        .firstOrFail()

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

  async getProduct(productSlug: string, includeInactiveVariations: boolean = false) {
    logger.info('fetching product by slug', { productSlug })
    const product = await Product.query()
      .where('slug', productSlug)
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

    logger.info('Product fetched successfully', { productSlug })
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
      ...(request.description !== undefined && { description: request.description }),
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
      .andWhereNull('is_deleted')
      .firstOrFail()

    await product.softDelete()

    logger.info('Product deleted successfully', { productId })
    return { message: 'Product deleted successfully' }
  }

  async restoreProduct(productId: number) {
    logger.info('restoring product', { productId })

    const product = await Product.query()
      .where('id', productId)
      .andWhereNotNull('is_deleted')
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
}
