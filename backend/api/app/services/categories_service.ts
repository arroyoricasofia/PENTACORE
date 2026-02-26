import Category from '#models/category'
import { type CategoriesIndexResponse } from '@pentacore/models'
import {
  type CategoryCreateRequest,
  type ReturnPolicyCreateRequest,
  type VariationAttributesIndexResponse,
} from '@pentacore/validators'
import ReturnPolicy from '#models/return_policy'
import logger from '@adonisjs/core/services/logger'
import type ReturnPoliciesService from '#services/return_policies_service'
import db from '@adonisjs/lucid/services/db'
import cache from '@adonisjs/cache/services/main'
import { normalize } from '@pentacore/utils'

export default class CategoriesService {
  constructor(protected returnPolicy: ReturnPoliciesService) {}

  async fetchAllCategories(): Promise<CategoriesIndexResponse[]> {
    return cache.getOrSet({
      key: 'categories_tree',
      factory: async () => {
        const categories = await Category.query()
          .orderBy('id', 'asc')
          .withScopes((scopes) => scopes.ignoreDeleted)

        return categories.map((category) => ({
          id: category.id,
          name: category.name,
          slug: category.slug,
          children: category.subCategories?.map((sub) => ({
            id: sub.id,
            name: sub.name,
            slug: sub.slug,
          })),
        }))
      },
      ttl: '5m',
    })
  }

  async fetchCategoryById(id: number) {
    logger.info('Fetching category by id', id)

    const category = await Category.query()
      .where('id', id)
      .withScopes((scopes) => scopes.ignoreDeleted)
      .first()

    if (!category) {
      logger.error('Invalid parameters for WarehousesController store', id)
      throw new Error('Category not found')
    }
    const attributes: VariationAttributesIndexResponse = {}

    const attrs = await category.related('attributes').query().orderBy('id', 'asc')

    logger.info('Fetching category attributes', { categoryId: id, attributesCount: attrs.length })
    await Promise.all(
      attrs.map(async (attr) => {
        if (!attributes[attr.name]) {
          attributes[attr.name] = []
        }
        const values = await attr.related('values').query().orderBy('id', 'asc')
        const existingIds = new Set(attributes[attr.name].map((v) => v?.id))
        for (const val of values) {
          if (!existingIds.has(val.id)) {
            attributes[attr.name].push(val)
          }
        }
      })
    )

    return { Category: category.toJSON(), attributes }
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
            for (const val of Object.values(attr.attributes)[0]) {
              await attribute.related('values').create(
                {
                  value: val,
                },
                { client: trx }
              )
            }
          })
        )
        for (const attr of request.attributes) {
          if (!attr) continue
          const attribute = await category.related('attributes').create({
            name: Object.keys(attr)[0],
          })
          for (const val of Object.values(attr.attributes)[0]) {
            await attribute.related('values').create(
              {
                value: val,
              },
              { client: trx }
            )
          }
        }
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
    category.slug = normalize(name)
    await category.save()
    logger.info('Category name updated successfully', { categoryId: id })
    return category
  }

  async updateCategoryReturnPolicy(id: number, returnPolicy: number | ReturnPolicyCreateRequest) {
    logger.info('changing return policy', { category: id, returnPolicy: returnPolicy })
    let policy: ReturnPolicy | null = null
    const category = await Category.query().where('id', id).first()
    if (!category) {
      logger.error('category not found', id)
      throw new Error('category not found')
    }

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
