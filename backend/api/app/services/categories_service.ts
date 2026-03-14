import Category from '#models/category'
import { type CategoryCreateRequest, type ReturnPolicyCreateRequest } from '@pentacore/validators'
import ReturnPolicy from '#models/return_policy'
import logger from '@adonisjs/core/services/logger'
import ReturnPoliciesService from '#services/return_policies_service'
import db from '@adonisjs/lucid/services/db'
import cache from '@adonisjs/cache/services/main'
import { inject } from '@adonisjs/core'
import { ProductUnit } from '@pentacore/models/enums/product_unit.js'
import { MeasurementAbbreviations } from '@pentacore/models'

@inject()
export default class CategoriesService {
  constructor(protected returnPolicy: ReturnPoliciesService) {}

  async fetchAllCategories() {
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
        .preload('returnPolicy')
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

  async createCategory(request: CategoryCreateRequest) {
    logger.info('Creating category', request)
    const trx = await db.transaction()

    let policy: ReturnPolicy | null = null

    if (request.returnPolicyId) {
      policy = await ReturnPolicy.find(request.returnPolicyId)
      if (!policy) {
        logger.error('return policy not found', request.returnPolicyId)
        await trx.rollback()
        throw new Error('policy not found')
      }
    }

    try {
      if (request.returnPolicy) {
        policy = await this.returnPolicy.createPolicy(request.returnPolicy)
      }

      logger.info('creating category object', request.name)
      const category = await Category.create(
        {
          name: request.name,
          measurement: request.measurement,
          returnPolicyId: policy?.id,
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
        logger.info('creating subcategories', request.subCategories)
        await Promise.all(
          request.subCategories.map(async (sub) => {
            if (!sub) return
            await category.related('subCategories').create(
              {
                name: sub,
              },
              { client: trx }
            )
          })
        )
      }

      logger.info('Category successfully created', category.id)
      await trx.commit()

      return category
    } catch (error) {
      await trx.rollback()
      throw error
    }
  }

  async updateCategoryName(id: number, name: string) {
    logger.info('Updating category name', { categoryId: id, newName: name })
    const category = await Category.query()
      .where('id', id)
      .withScopes((scopes) => scopes.ignoreDeleted)
      .first()
    if (!category) {
      logger.error('Category not found for name update', id)
      return Error('Category not found')
    }
    category.name = name
    await category.save()
    logger.info('Category name updated successfully', { categoryId: id })
    return category
  }

  async updateCategoryUnit(id: number, measurement: ProductUnit) {
    logger.info('Updating category unit', id, measurement)
    const category = await Category.findOrFail(id)

    category.measurement = measurement
    await category.save()
    logger.info('Updated Category unit', category)

    return { measurement }
  }

  async updateCategoryReturnPolicy(id: number, returnPolicy: number | ReturnPolicyCreateRequest) {
    logger.info('changing return policy', { category: id, returnPolicy: returnPolicy })
    let policy: ReturnPolicy | null = null
    const category = await Category.findOrFail(id)

    if (typeof returnPolicy === 'number') {
      policy = await ReturnPolicy.find(returnPolicy)
      if (!policy) {
        logger.error('return policy not found', returnPolicy)
        throw new Error('Return policy not found')
      }
    } else {
      policy = await this.returnPolicy.createPolicy(returnPolicy)
    }

    category.merge({
      returnPolicyId: policy.id,
    })
    await category.save()
    logger.info('Category return policy updated successfully', { categoryId: id })
    return category
  }

  async deleteCategory(id: number) {
    logger.info('Deleting category', id)
    const category = await Category.query()
      .where('id', id)
      .withScopes((scopes) => scopes.ignoreDeleted)
      .first()
    if (!category) {
      logger.error('Category not found for deletion', id)
      return Error('Category not found')
    }
    await category.softDelete()
    logger.info('Category deleted successfully', id)
    return true
  }

  async restoreCategory(id: number) {
    logger.info('Restoring category', id)
    const category = await Category.query().where('id', id).first()
    if (!category) {
      logger.error('Category not found for restoration', id)
      return Error('Category not found')
    }
    await category.restore()
    logger.info('Category restored successfully', id)
    return true
  }
}
