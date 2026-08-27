import Category from '#models/category'
import Variation from '#models/variation'
import { type CategoryCreateRequest, type CategoriesIndexParamsRaw } from '@pentacore/validators'
import logger from '@adonisjs/core/services/logger'
import db from '@adonisjs/lucid/services/db'
import cache from '@adonisjs/cache/services/main'
import { inject } from '@adonisjs/core'
import { ProductUnit, MeasurementAbbreviations, ItemClass } from '@pentacore/models'
import { createSlug } from '@pentacore/utils'
import AuditService from '#services/audit_service'
import type User from '#models/user'
import type { HttpContext } from '@adonisjs/core/http'

@inject()
export default class CategoriesService {
  constructor(protected audit: AuditService) {}

  private normalizeSubCategoryNames(subCategories: Array<string | undefined>): string[] {
    const normalizedNames = subCategories
      .filter((subCategory): subCategory is string => typeof subCategory === 'string')
      .map((subCategory) => subCategory.trim())
      .filter((subCategory) => subCategory.length > 0)

    return Array.from(new Set(normalizedNames))
  }

  async fetchAllCategories(params?: CategoriesIndexParamsRaw) {
    const search = (params?.search || params?.query)?.trim()
    if (search) {
      const q = `%${search}%`
      return Category.query()
        .orderBy('id', 'asc')
        .withScopes((scopes) => scopes.ignoreDeleted)
        .preload('subCategories')
        .where((queryBuilder) => {
          queryBuilder.whereILike('name', q).orWhereHas('subCategories', (subQuery) => {
            subQuery.whereILike('name', q)
          })
        })
    }

    return cache.getOrSet({
      key: 'categories_tree',
      factory: async () => {
        return Category.query()
          .orderBy('id', 'asc')
          .preload('subCategories')
          .withScopes((scopes) => scopes.ignoreDeleted)
      },
      ttl: '5m',
    })
  }

  async fetchCategory(id: number | string) {
    logger.info('Fetching category', id)

    let category
    if (typeof id === 'string') {
      category = await Category.query()
        .where('slug', id)
        .withScopes((scopes) => scopes.ignoreDeleted)
        .preload('attributes', (attrQuery) => {
          attrQuery.select('id', 'name', 'measurement', 'categoryId').orderBy('id', 'asc')
          attrQuery.preload('values', (valQuery) => {
            valQuery.select('id', 'value').orderBy('id', 'asc')
          })
        })
        .preload('subCategories', (subQuery) => {
          subQuery.select('id', 'name', 'categoryId').orderBy('id', 'asc')
        })

        .firstOrFail()
    } else {
      category = await Category.query()
        .where('id', id)
        .withScopes((scopes) => scopes.ignoreDeleted)
        .preload('attributes', (attrQuery) => {
          attrQuery
            .select('id', 'name', 'measurement', 'categoryId')
            .orderBy('id', 'asc')
            .preload('values', (valQuery) => {
              valQuery.select('id', 'value').orderBy('id', 'asc')
            })
        })
        .preload('subCategories', (subQuery) => {
          subQuery.select('id', 'name', 'categoryId').orderBy('id', 'asc')
        })
        .firstOrFail()
    }

    logger.info('Fetching category attributes', { categoryId: id })

    return category
  }

  async fetchCategoryVariations(categoryId: number, subCategoryId?: number) {
    logger.info('Fetching category variations', { categoryId, subCategoryId })

    return Variation.query()
      .withScopes((scopes) => scopes.ignoreDeleted())
      .whereHas('product', (productQuery) => {
        productQuery.withScopes((scopes) => scopes.ignoreDeleted())
        productQuery.where('category_id', categoryId)

        if (subCategoryId) {
          productQuery.where('sub_category_id', subCategoryId)
        }
      })
      .preload('product', (productQuery) => {
        productQuery
          .select('id', 'name', 'slug', 'categoryId', 'subCategoryId')
          .preload('category', (categoryQuery) => {
            categoryQuery.select('id', 'name', 'slug', 'measurement')
          })
          .preload('subCategory', (subCategoryQuery) => {
            subCategoryQuery.select('id', 'name', 'slug')
          })
      })
      .preload('attributeValues', (attributeValueQuery) => {
        attributeValueQuery
          .select('id', 'attributeId', 'value')
          .preload('attribute', (attributeQuery) => {
            attributeQuery.select('id', 'name', 'measurement', 'categoryId')
          })
      })
      .preload('image', (imageQuery) => {
        imageQuery.select('id', 'url')
      })
      .orderBy('product_id', 'asc')
      .orderBy('id', 'asc')
  }

  async createCategory(request: CategoryCreateRequest, actor?: User, ctx?: HttpContext) {
    logger.info('Creating category', request)
    const trx = await db.transaction()

    try {
      logger.info('creating category object', request.name)
      const category = await Category.create(
        {
          name: request.name,
          measurement: request.measurement,
          itemClass: request.itemClass,
        },
        { client: trx }
      )

      if (request.attributes) {
        logger.info('creating attributes', request.attributes)
        await Promise.all(
          request.attributes.map(async (attr) => {
            if (!attr) return
            const attribute = await category.related('attributes').create(
              {
                name: Object.keys(attr.attributes)[0],
                measurement: attr.measurement,
              },
              { client: trx }
            )
            const abbr = MeasurementAbbreviations[attr.measurement]
            for (const val of Object.values(attr.attributes)[0]) {
              await attribute.related('values').create(
                {
                  value: val + ' ' + abbr,
                },
                { client: trx }
              )
            }
          })
        )
      }

      if (request.subCategories) {
        const normalizedSubCategories = this.normalizeSubCategoryNames(request.subCategories)
        logger.info('creating subcategories', normalizedSubCategories)

        await Promise.all(
          normalizedSubCategories.map(async (subCategoryName) => {
            await category.related('subCategories').create(
              {
                name: subCategoryName,
                slug: `${category.slug}-${createSlug(subCategoryName)}`,
              },
              { client: trx }
            )
          })
        )
      }

      logger.info('Category successfully created', category.id)
      await trx.commit()
      await cache.delete({ key: 'categories_tree' })

      if (actor) {
        await this.audit.log(actor, {
          event: 'catalog.category_created',
          auditableType: 'Category',
          auditableId: category.id.toString(),
          newValues: category.toJSON(),
          ctx,
        })
      }

      return category
    } catch (error) {
      await trx.rollback()
      throw error
    }
  }

  async updateCategoryName(id: number, name: string, actor?: User, ctx?: HttpContext) {
    logger.info('Updating category name', { categoryId: id, newName: name })
    const category = await Category.query()
      .where('id', id)
      .withScopes((scopes) => scopes.ignoreDeleted)
      .first()
    if (!category) {
      logger.error('Category not found for name update', id)
      return Error('Category not found')
    }
    const oldValues = category.toJSON()
    category.name = name
    await category.save()
    await cache.delete({ key: 'categories_tree' })
    logger.info('Category name updated successfully', { categoryId: id })

    if (actor) {
      await this.audit.log(actor, {
        event: 'catalog.category_updated',
        auditableType: 'Category',
        auditableId: category.id.toString(),
        oldValues,
        newValues: category.toJSON(),
        ctx,
      })
    }

    return category
  }

  async updateCategoryUnit(id: number, measurement: ProductUnit, actor?: User, ctx?: HttpContext) {
    logger.info('Updating category unit', id, measurement)
    const category = await Category.findOrFail(id)
    const oldValues = category.toJSON()

    category.measurement = measurement
    await category.save()
    await cache.delete({ key: 'categories_tree' })
    logger.info('Updated Category unit', category)

    if (actor) {
      await this.audit.log(actor, {
        event: 'catalog.category_updated',
        auditableType: 'Category',
        auditableId: category.id.toString(),
        oldValues,
        newValues: category.toJSON(),
        ctx,
      })
    }

    return { measurement }
  }

  async updateCategoryItemClass(id: number, itemClass: ItemClass, actor?: User, ctx?: HttpContext) {
    logger.info('Updating category item class', id, itemClass)
    const category = await Category.findOrFail(id)
    const oldValues = category.toJSON()

    category.itemClass = itemClass
    await category.save()
    await cache.delete({ key: 'categories_tree' })
    logger.info('Updated Category item class', category)

    if (actor) {
      await this.audit.log(actor, {
        event: 'catalog.category_updated',
        auditableType: 'Category',
        auditableId: category.id.toString(),
        oldValues,
        newValues: category.toJSON(),
        ctx,
      })
    }

    return { itemClass }
  }

  async deleteCategory(id: number, actor?: User, ctx?: HttpContext) {
    logger.info('Deleting category', id)
    const category = await Category.query()
      .where('id', id)
      .withScopes((scopes) => scopes.ignoreDeleted)
      .first()
    if (!category) {
      logger.error('Category not found for deletion', id)
      return Error('Category not found')
    }
    const oldValues = category.toJSON()
    await category.softDelete()
    await cache.delete({ key: 'categories_tree' })
    logger.info('Category deleted successfully', id)

    if (actor) {
      await this.audit.log(actor, {
        event: 'catalog.category_deleted',
        auditableType: 'Category',
        auditableId: category.id.toString(),
        oldValues,
        ctx,
      })
    }

    return true
  }

  async restoreCategory(id: number, actor?: User, ctx?: HttpContext) {
    logger.info('Restoring category', id)
    const category = await Category.query().where('id', id).first()
    if (!category) {
      logger.error('Category not found for restoration', id)
      return Error('Category not found')
    }
    const oldValues = category.toJSON()
    await category.restore()
    await cache.delete({ key: 'categories_tree' })
    logger.info('Category restored successfully', id)

    if (actor) {
      await this.audit.log(actor, {
        event: 'catalog.category_restored',
        auditableType: 'Category',
        auditableId: category.id.toString(),
        oldValues,
        newValues: category.toJSON(),
        ctx,
      })
    }

    return true
  }
}
