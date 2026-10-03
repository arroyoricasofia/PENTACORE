import logger from '@adonisjs/core/services/logger'
import AuditService from '#services/audit_service'
import type User from '#models/user'
import type { HttpContext } from '@adonisjs/core/http'
import {
  ProductIndexParams,
  ProductUpdateBasicInfoRequest,
  ProductUpdateIncrementRequest,
  ProductCreateRequest,
  ReturnPolicyCreateRequest,
} from '@pentacore/validators'
import Category from '#models/category'
import SubCategory from '#models/sub_category'
import db from '@adonisjs/lucid/services/db'
import Product from '#models/product'
import VariationsService from '#services/variations_service'
import { inject } from '@adonisjs/core'
import Variation from '#models/variation'
import { createSlug } from '@pentacore/utils'
import StocksService from '#services/stocks_service'
import Warehouse from '#models/warehouse'
import WarehouseStock from '#models/warehouse_stock'
import DOMPurify from 'isomorphic-dompurify'
import { ProductStatus, ProductType, CustomerProductDiscountStatus } from '@pentacore/models'
import ReturnPolicy from '#models/return_policy'
import ReturnPoliciesService from '#services/return_policies_service'

@inject()
export default class ProductsService {
  constructor(
    protected variationsService: VariationsService,
    protected stocks: StocksService,
    protected returnPolicies: ReturnPoliciesService,
    protected audit: AuditService
  ) {}

  async createProduct(request: ProductCreateRequest, actor?: User, ctx?: HttpContext) {
    logger.info('creating product', request.name)

    const existing = await Product.query().where('slug', createSlug(request.name)).first()

    if (existing) {
      throw new Error(
        'A product with the same name already exists. Please choose a different name.'
      )
    }

    const category = await Category.findOrFail(request.categoryId)

    if (request.subCategoryId) {
      await SubCategory.query()
        .where('id', request.subCategoryId)
        .where('categoryId', category.id)
        .firstOrFail()
    }

    const variations = request.variations ?? []
    let policy: ReturnPolicy | null = null

    if (request.returnPolicyId) {
      policy = await ReturnPolicy.find(request.returnPolicyId)
      if (!policy) {
        logger.error('return policy not found', request.returnPolicyId)
        throw new Error('Return policy not found')
      }
    }

    const trx = await db.transaction()

    const warehouseIds = await Warehouse.query({ client: trx })
      .select('id')
      .then((warehouses) => warehouses.map((w) => w.id))

    try {
      if (request.returnPolicy) {
        policy = await this.returnPolicies.createPolicy(request.returnPolicy)
      }

      const product = await category.related('products').create(
        {
          name: request.name,
          description: '',
          type: request.type ?? ProductType.FAST,
          subCategoryId: request.subCategoryId,
          slug: createSlug(request.name),
          returnPolicyId: policy?.id ?? null,
        },
        { client: trx }
      )
      logger.info('Product created successfully', { productId: product.id })

      // Create variations, verifying and generating SKU per variation
      for (const attributes of variations) {
        logger.info('verifying attribute values for variation', attributes)
        const validatedValues = await this.variationsService.verifyAttributeValues(
          attributes,
          category.id,
          trx
        )

        const variationDetails = this.variationsService.generateSku(product, validatedValues)

        const newVariation = await product.related('variations').create(
          {
            name: variationDetails.name,
            sku: variationDetails.sku,
          },
          { client: trx }
        )

        logger.info('created variation and assigning attribute values', attributes)
        if (attributes.length > 0) {
          await newVariation.related('attributeValues').attach(attributes, trx)
        }

        logger.info('creating stock objects for variation', newVariation.id)
        // Slow-moving items are managed manually and should be immediately visible (is_active=true).
        // Fast-moving items start inactive and auto-activate on first good stock receipt.
        const isSlowMoving = (request.type ?? ProductType.FAST) === ProductType.SLOW
        if (isSlowMoving) {
          const pivotData = Object.fromEntries(warehouseIds.map((id) => [id, { is_active: true }]))
          await newVariation.useTransaction(trx).related('warehouseStocks').attach(pivotData)
        } else {
          await newVariation.useTransaction(trx).related('warehouseStocks').attach(warehouseIds)
        }
      }

      await trx.commit()
      logger.info('Product creation transaction committed successfully', { productId: product.id })

      if (actor) {
        await this.audit.log(actor, {
          event: 'product.created',
          auditableType: 'Product',
          auditableId: product.id.toString(),
          newValues: product.toJSON(),
          ctx,
        })
      }

      await product.load('category', (categoryQuery) => {
        categoryQuery.select('id', 'measurement')
      })
      return product
    } catch (error) {
      logger.error('Error creating product', {
        error: error instanceof Error ? error.message : String(error),
      })
      await trx.rollback()
      throw error
    }
  }

  async productsIndex(request: ProductIndexParams, customerId?: string, isStaff: boolean = false) {
    logger.info('fetching products by category', { request, isStaff })

    const query = Product.query()
      .select(
        'id',
        'name',
        'slug',
        'type',
        'categoryId',
        'subCategoryId',
        'defaultVariationId',
        'thumbnailFileId',
        'increment'
      )
      .withScopes((scopes) => scopes.ignoreDeleted())
      .whereHas('category', (categoryQuery) => {
        categoryQuery.withScopes((scopes) => scopes.ignoreDeleted())
      })
      .preload('subCategory', (subCategoryQuery) => {
        subCategoryQuery.select('id', 'name', 'slug')
      })
      .preload('category', (categoryQuery) => {
        categoryQuery.select('id', 'name', 'slug', 'measurement')
      })
      .preload('defaultVariation', (variationQuery) => {
        variationQuery
          .withScopes((s) => s.ignoreDeleted())
          .select('id', 'productId', 'sku', 'srp', 'isAvailable', 'forReview')
          .preload('stocks', (stocksQuery) => {
            stocksQuery.preload('warehouse', (wq) => {
              wq.select('id', 'name', 'is_default', 'address_id')
              wq.preload('address')
            })
          })
          .preload('prices', (pq) => {
            pq.preload('warehouse', (wq) => {
              wq.select('id', 'name', 'is_default', 'address_id')
              wq.preload('address')
            })
          })
        if (customerId) {
          variationQuery.preload('customerProductDiscounts', (dq) => {
            dq.where('user_id', customerId).whereIn('status', [
              CustomerProductDiscountStatus.APPROVED,
              CustomerProductDiscountStatus.PENDING_ADJUSTMENT,
            ])
          })
        }
      })
      .preload('thumbnail', (thumbnailQuery) => {
        thumbnailQuery.select('id', 'url', 'disk', 'mimeType', 'key', 'originalFilename')
      })
      .withCount('variations', (variationsCount) => {
        variationsCount.as('variationsCount')
      })
      .withCount('variations', (availableVariationsCount) => {
        availableVariationsCount
          .as('activeVariations')
          .withScopes((s) => s.ignoreDeleted())
          .where('forReview', false)
          .where((sub) => {
            sub.where('isAvailable', true).orWhereExists((exists) => {
              exists
                .from('warehouse_stocks')
                .whereColumn('warehouse_stocks.variation_id', 'variations.id')
                .where('warehouse_stocks.good', '>', 0)
            })
          })
      })
      .withCount('variations', (unpricedCount) => {
        unpricedCount
          .as('unpricedVariationsCount')
          .withScopes((s) => s.ignoreDeleted())
          .where((unpricedCheck) => {
            unpricedCheck
              .where((srpCheck) => {
                srpCheck.where('srp', '<=', 0).orWhereNull('srp')
              })
              .whereDoesntHave('prices', (priceQuery) => {
                priceQuery.where('price', '>', 0)
              })
          })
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
      const STATUS_HANDLERS: Record<string, (q: typeof query) => void> = {
        [ProductStatus.AVAILABLE]: (q) =>
          q.whereHas('variations', (vQuery) => {
            vQuery.withScopes((s) => s.ignoreDeleted())
            vQuery.where('forReview', false).where((sub) => {
              sub.where('isAvailable', true).orWhereExists((exists) => {
                exists
                  .from('warehouse_stocks')
                  .whereColumn('warehouse_stocks.variation_id', 'variations.id')
                  .where('warehouse_stocks.good', '>', 0)
              })
            })
          }),
        [ProductStatus.UNAVAILABLE]: (q) =>
          q.whereDoesntHave('variations', (vQuery) => {
            vQuery.withScopes((s) => s.ignoreDeleted())
            vQuery.where('forReview', false).where((sub) => {
              sub.where('isAvailable', true).orWhereExists((exists) => {
                exists
                  .from('warehouse_stocks')
                  .whereColumn('warehouse_stocks.variation_id', 'variations.id')
                  .where('warehouse_stocks.good', '>', 0)
              })
            })
          }),
        [ProductStatus.FOR_REVIEW]: (q) =>
          q.whereHas('variations', (vQuery) => {
            vQuery.withScopes((s) => s.ignoreDeleted())
            vQuery.where('forReview', true)
          }),
        [ProductStatus.NEEDS_ATTENTION]: (q) =>
          // Products that have at least one non-deleted variation with no valid selling price.
          // A variation is "unpriced" when SRP <= 0 or null AND has no warehouse_prices row with price > 0.
          q.whereHas('variations', (vQuery) => {
            vQuery.withScopes((s) => s.ignoreDeleted())
            vQuery.where((unpricedCheck) => {
              unpricedCheck
                .where((srpCheck) => {
                  srpCheck.where('srp', '<=', 0).orWhereNull('srp')
                })
                .whereDoesntHave('prices', (priceQuery) => {
                  priceQuery.where('price', '>', 0)
                })
            })
          }),
      }

      query.where((group) => {
        for (const status of request.status!) {
          STATUS_HANDLERS[status]?.(group.orWhere((q) => q))
        }
      })
    } else if (!isStaff) {
      // --- Storefront customer catalog filters (non-staff) ---
      // 1. Only show slow moving products OR in-stock fast moving products
      query.where((q) => {
        q.where('products.type', ProductType.SLOW).orWhere((fastGroup) => {
          fastGroup
            .where((typeCheck) => {
              typeCheck.where('products.type', ProductType.FAST).orWhereNull('products.type')
            })
            .whereExists((exists) => {
              exists
                .from('warehouse_stocks as ws')
                .join('variations as v', 'ws.variation_id', 'v.id')
                .whereColumn('v.product_id', 'products.id')
                .whereNull('v.deleted_at')
                .where('ws.good', '>', 0)
            })
        })
      })

      // 2. Store catalog zero-price safety filter: hide unpriced items from customer store
      query.whereDoesntHave('variations', (vQuery) => {
        vQuery.withScopes((s) => s.ignoreDeleted())
        vQuery.where((unpricedCheck) => {
          unpricedCheck
            .where((srpCheck) => {
              srpCheck.where('srp', '<=', 0).orWhereNull('srp')
            })
            .whereDoesntHave('prices', (priceQuery) => {
              priceQuery.where('price', '>', 0)
            })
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

    query.orderByRaw(`
      CASE
        WHEN (products.type = 'fast moving' OR products.type IS NULL) AND EXISTS (
          SELECT 1 FROM warehouse_stocks ws
          JOIN variations v ON ws.variation_id = v.id
          WHERE v.product_id = products.id AND v.deleted_at IS NULL AND ws.good > 0
        ) THEN 1
        WHEN (products.type = 'fast moving' OR products.type IS NULL) THEN 2
        WHEN products.type = 'slow moving' THEN 3
        ELSE 4
      END ASC
    `)
    query.orderBy('name', 'asc')

    const products = await query.paginate(request.page ?? 1, request.perPage)

    logger.info('Products fetched successfully', { count: products.total })
    return products.serialize()
  }

  async getProduct(
    id: number | string,
    includeInactiveVariations: boolean = false,
    customerId?: string
  ) {
    logger.info('fetching product', { id })

    const query = Product.query()

    if (typeof id === 'string') {
      query.where('slug', id)
    } else {
      query.where('id', id)
    }

    const product = await query
      .preload('thumbnail', (thumbnailQuery) => {
        thumbnailQuery.select('id', 'url', 'sortOrder')
      })
      .preload('defaultVariation', (variationQuery) => {
        variationQuery.withScopes((s) => s.ignoreDeleted())
        variationQuery.select('id', 'productId', 'sku', 'srp', 'isAvailable', 'forReview')
        variationQuery.preload('stocks', (stocksQuery) => {
          stocksQuery.preload('warehouse', (wq) => {
            wq.select('id', 'name', 'is_default', 'address_id')
            wq.preload('address')
          })
        })
        variationQuery.preload('prices', (pq) => {
          pq.preload('warehouse', (wq) => {
            wq.select('id', 'name', 'is_default', 'address_id')
            wq.preload('address')
          })
        })
        if (customerId) {
          variationQuery.preload('customerProductDiscounts', (dq) => {
            dq.where('user_id', customerId).whereIn('status', [
              CustomerProductDiscountStatus.APPROVED,
              CustomerProductDiscountStatus.PENDING_ADJUSTMENT,
            ])
          })
        }
      })
      .preload('imagesRelation', (q) => {
        q.orderBy('sortOrder', 'asc')
      })
      .preload('category', (categoryQuery) => {
        categoryQuery.select('id', 'name', 'slug', 'measurement')
        categoryQuery.preload('subCategories', (subCategoryQuery) => {
          subCategoryQuery.select('id', 'name', 'slug')
        })
        categoryQuery.preload('attributes', (attributeQuery) => {
          attributeQuery.select('id', 'name')
        })
      })
      .preload('subCategory', (subCategoryQuery) => {
        subCategoryQuery.select('id', 'name', 'slug')
      })
      .preload('returnPolicy')
      .preload('variations', (q) => {
        if (!includeInactiveVariations) {
          q.withScopes((s) => s.ignoreDeleted())
        }
        q.preload('attributeValues', (attributeQuery) => {
          attributeQuery.preload('attribute')
        })
        q.preload('stocks', (stocksQuery) => {
          stocksQuery.preload('warehouse', (wq) => {
            wq.select('id', 'name', 'is_default', 'address_id')
            wq.preload('address')
          })
        })
        q.preload('image')
        q.preload('prices', (pq) => {
          pq.preload('warehouse', (wq) => {
            wq.select('id', 'name', 'is_default', 'address_id')
            wq.preload('address')
          })
        })
        if (customerId) {
          q.preload('customerProductDiscounts', (dq) => {
            dq.where('user_id', customerId).whereIn('status', [
              CustomerProductDiscountStatus.APPROVED,
              CustomerProductDiscountStatus.PENDING_ADJUSTMENT,
            ])
          })
        }
      })
      .withCount('variations', (q) => {
        q.as('variationsCount')
      })
      .withCount('variations', (q) => {
        q.as('activeVariations')
          .withScopes((s) => s.ignoreDeleted())
          .where('forReview', false)
          .where((sub) => {
            sub.where('isAvailable', true).orWhereExists((exists) => {
              exists
                .from('warehouse_stocks')
                .whereColumn('warehouse_stocks.variation_id', 'variations.id')
                .where('warehouse_stocks.good', '>', 0)
            })
          })
      })
      .firstOrFail()

    logger.info('Product fetched successfully', { id })
    return product.serialize()
  }

  async updateBasicInfo(
    productId: number,
    request: ProductUpdateBasicInfoRequest,
    actor?: User,
    ctx?: HttpContext
  ) {
    logger.info('updating product basic info', { productId: productId })

    const trx = await db.transaction()

    try {
      const product = await Product.query({ client: trx })
        .withScopes((scopes) => scopes.ignoreDeleted())
        .where('id', productId)
        .firstOrFail()

      const oldValues = product.toJSON()

      if (request.subCategoryId === null) {
        product.subCategoryId = null
      } else if (request.subCategoryId !== undefined) {
        await SubCategory.query({ client: trx })
          .where('id', request.subCategoryId)
          .where('categoryId', product.categoryId)
          .firstOrFail()

        product.subCategoryId = request.subCategoryId
      }

      if (request.name) {
        const newSlug = createSlug(request.name)
        const existing = await Product.query({ client: trx })
          .where('slug', newSlug)
          .where('id', '!=', productId)
          .first()

        if (existing) {
          throw new Error(
            'Another product with the same name already exists. Please choose a different name.'
          )
        }

        product.name = request.name
        product.slug = newSlug
      }

      if (request.type !== undefined) {
        product.type = request.type

        if (request.type === ProductType.SLOW) {
          const variationIds = await product
            .related('variations')
            .query()
            .useTransaction(trx)
            .select('id')
            .then((vars) => vars.map((v) => v.id))

          if (variationIds.length > 0) {
            await WarehouseStock.query({ client: trx })
              .whereIn('variationId', variationIds)
              .update({
                critical_level: 0,
                low_stock_level: 0,
              })
          }
        }
      }

      await product.useTransaction(trx).save()
      await trx.commit()

      logger.info('Product basic info updated successfully', { productId: product.id })

      if (actor) {
        await this.audit.log(actor, {
          event: 'product.updated',
          auditableType: 'Product',
          auditableId: product.id.toString(),
          oldValues,
          newValues: product.toJSON(),
          ctx,
        })
      }

      await product.load('category', (categoryQuery) => {
        categoryQuery.select('id', 'measurement')
      })
      return product.serialize()
    } catch (error) {
      await trx.rollback()
      throw error
    }
  }

  async updateProductIncrement(
    productId: number,
    request: ProductUpdateIncrementRequest,
    actor?: User,
    ctx?: HttpContext
  ) {
    logger.info('updating product increment', { productId })

    const trx = await db.transaction()

    try {
      const product = await Product.query({ client: trx })
        .withScopes((scopes) => scopes.ignoreDeleted())
        .where('id', productId)
        .firstOrFail()

      const oldValues = product.toJSON()

      product.increment = request.increment

      if (request.applyToCategoryAndProducts) {
        await Category.query({ client: trx })
          .where('id', product.categoryId)
          .update({ increment: request.increment })

        await Product.query({ client: trx })
          .where('categoryId', product.categoryId)
          .where('id', '!=', product.id)
          .update({ increment: request.increment })
      }

      await product.useTransaction(trx).save()
      await trx.commit()

      logger.info('Product increment updated successfully', { productId: product.id })

      if (actor) {
        await this.audit.log(actor, {
          event: 'product.updated',
          auditableType: 'Product',
          auditableId: product.id.toString(),
          oldValues,
          newValues: product.toJSON(),
          ctx,
        })
      }

      await product.load('category', (categoryQuery) => {
        categoryQuery.select('id', 'measurement')
      })
      return product.serialize()
    } catch (error) {
      await trx.rollback()
      throw error
    }
  }

  async deleteProduct(productId: number, actor?: User, ctx?: HttpContext) {
    logger.info('deleting product', { productId })

    const product = await Product.query()
      .where('id', productId)
      .andWhereNull('deleted_at')
      .firstOrFail()

    await product.softDelete()

    logger.info('Product deleted successfully', { productId })

    if (actor) {
      await this.audit.log(actor, {
        event: 'product.deleted',
        auditableType: 'Product',
        auditableId: product.id.toString(),
        oldValues: product.toJSON(),
        ctx,
      })
    }

    return { message: 'Product deleted successfully' }
  }

  async restoreProduct(productId: number, actor?: User, ctx?: HttpContext) {
    logger.info('restoring product', { productId })

    const product = await Product.query()
      .where('id', productId)
      .andWhereNotNull('deleted_at')
      .firstOrFail()

    await product.restore()

    logger.info('Product restored successfully', { productId })

    if (actor) {
      await this.audit.log(actor, {
        event: 'product.restored',
        auditableType: 'Product',
        auditableId: product.id.toString(),
        newValues: product.toJSON(),
        ctx,
      })
    }

    return { message: 'Product restored successfully' }
  }

  async updateAssociatedVariation(
    productId: number,
    variationId: number | null,
    actor?: User,
    ctx?: HttpContext
  ) {
    logger.info('updating associated variation for product', { productId, variationId })

    const product = await Product.query().where('id', productId).firstOrFail()
    const oldValues = product.toJSON()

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

    if (actor) {
      await this.audit.log(actor, {
        event: 'product.associated_variation_updated',
        auditableType: 'Product',
        auditableId: product.id.toString(),
        oldValues,
        newValues: product.toJSON(),
        ctx,
      })
    }
  }

  async updateDefaultVariation(
    productId: number,
    variationId: number,
    actor?: User,
    ctx?: HttpContext
  ) {
    logger.info('updating default variation for product', { productId, variationId })

    const product = await Product.query().where('id', productId).firstOrFail()
    const oldValues = product.toJSON()
    const variation = await Variation.query().where('id', variationId).firstOrFail()

    if (variation.productId !== product.id) {
      throw new Error('Default variation must belong to the same product')
    }

    await product.related('defaultVariation').associate(variation)

    if (actor) {
      await this.audit.log(actor, {
        event: 'product.default_variation_updated',
        auditableType: 'Product',
        auditableId: product.id.toString(),
        oldValues,
        newValues: product.toJSON(),
        ctx,
      })
    }
  }

  async updateProductDescription(
    productId: number,
    description: string,
    actor?: User,
    ctx?: HttpContext
  ) {
    logger.info('updating product description', { productId })

    const product = await Product.query().where('id', productId).firstOrFail()
    const oldValues = product.toJSON()
    product.description = DOMPurify.sanitize(description)
    await product.save()

    logger.info('Product description updated successfully', { productId })

    if (actor) {
      await this.audit.log(actor, {
        event: 'product.description_updated',
        auditableType: 'Product',
        auditableId: product.id.toString(),
        oldValues,
        newValues: product.toJSON(),
        ctx,
      })
    }
  }

  async updateProductReturnPolicy(
    productId: number,
    returnPolicy: number | ReturnPolicyCreateRequest | null,
    actor?: User,
    ctx?: HttpContext
  ) {
    logger.info('changing return policy for product', { productId, returnPolicy })
    const product = await Product.findOrFail(productId)
    const oldValues = product.toJSON()

    if (returnPolicy === null) {
      product.returnPolicyId = null
    } else if (typeof returnPolicy === 'number') {
      const policy = await ReturnPolicy.find(returnPolicy)
      if (!policy) {
        logger.error('return policy not found', returnPolicy)
        throw new Error('Return policy not found')
      }
      product.returnPolicyId = policy.id
    } else {
      const policy = await this.returnPolicies.createPolicy(returnPolicy)
      product.returnPolicyId = policy.id
    }

    await product.save()
    logger.info('Product return policy updated successfully', { productId })

    if (actor) {
      await this.audit.log(actor, {
        event: 'product.return_policy_updated',
        auditableType: 'Product',
        auditableId: product.id.toString(),
        oldValues,
        newValues: product.toJSON(),
        ctx,
      })
    }

    await product.load('category', (categoryQuery) => {
      categoryQuery.select('id', 'measurement')
    })
    await product.load('returnPolicy')
    return product
  }
}
