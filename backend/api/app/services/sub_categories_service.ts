import logger from '@adonisjs/core/services/logger'
import SubCategory from '#models/sub_category'
import { createSlug } from '@pentacore/utils'
import cache from '@adonisjs/cache/services/main'
import Category from '#models/category'
import AuditService from '#services/audit_service'
import type User from '#models/user'
import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'

@inject()
export default class SubCategoriesService {
  constructor(protected audit: AuditService) {}
  async getCategorySubCategories(categoryId: number) {
    logger.info('Grabbing Category Sub Categories', { categoryId })
    return cache.getOrSet({
      key: `category_${categoryId}_sub_categories`,
      factory: async () => {
        const subCategories = await SubCategory.query().where('category_id', categoryId)
        return subCategories.map((subCategory) => ({
          id: subCategory.id,
          name: subCategory.name,
          slug: subCategory.slug,
        }))
      },
      ttl: '5m',
    })
  }

  async createSubCategory(name: string, categoryId: number, actor?: User, ctx?: HttpContext) {
    const normalizedName = name.trim()
    logger.info('Creating Sub Category', { name: normalizedName, categoryId })
    const category = await Category.findOrFail(categoryId)
    const subCategory = await SubCategory.create({
      name: normalizedName,
      categoryId: categoryId,
      slug: `${category.slug}-${createSlug(normalizedName)}`,
    })

    if (!subCategory) {
      logger.error('Failed to Create Sub Category', { name, categoryId })
      throw new Error('Failed to create sub category')
    }

    await cache.delete({ key: 'categories_tree' })
    await cache.delete({ key: `category_${categoryId}_sub_categories` })

    logger.info('Subcategory created successfully', { subCategoryId: subCategory.id })

    if (actor) {
      await this.audit.log(actor, {
        event: 'catalog.sub_category_created',
        auditableType: 'SubCategory',
        auditableId: subCategory.id.toString(),
        newValues: subCategory.toJSON(),
        ctx,
      })
    }

    return subCategory.serialize()
  }

  async updateSubCategoryName(id: number, name: string, actor?: User, ctx?: HttpContext) {
    const normalizedName = name.trim()
    logger.info('Updating Sub Category Name', { id, name: normalizedName })
    const subCategory = await SubCategory.find(id)
    if (!subCategory) {
      logger.error('Sub Category Not Found', { id })
      throw new Error('Sub Category not found')
    }
    const oldValues = subCategory.toJSON()

    const category = await Category.findOrFail(subCategory.categoryId)

    subCategory.name = normalizedName
    subCategory.slug = `${category.slug}-${createSlug(normalizedName)}`
    await subCategory.save()

    await cache.delete({ key: 'categories_tree' })
    await cache.delete({ key: `category_${subCategory.categoryId}_sub_categories` })

    logger.info('Sub Category Updated Successfully', { id })

    if (actor) {
      await this.audit.log(actor, {
        event: 'catalog.sub_category_updated',
        auditableType: 'SubCategory',
        auditableId: subCategory.id.toString(),
        oldValues,
        newValues: subCategory.toJSON(),
        ctx,
      })
    }

    return subCategory
  }

  async deleteSubCategory(id: number, actor?: User, ctx?: HttpContext) {
    logger.info('Deleting Sub Category', { id })
    const subCategory = await SubCategory.find(id)
    if (!subCategory) {
      logger.error('Sub Category Not Found', { id })
      return Error('Sub Category not found')
    }
    const oldValues = subCategory.toJSON()
    await subCategory.delete()

    await cache.delete({ key: 'categories_tree' })
    await cache.delete({ key: `category_${subCategory.categoryId}_sub_categories` })

    logger.info('Sub Category Deleted Successfully', { id })

    if (actor) {
      await this.audit.log(actor, {
        event: 'catalog.sub_category_deleted',
        auditableType: 'SubCategory',
        auditableId: subCategory.id.toString(),
        oldValues,
        ctx,
      })
    }

    return true
  }
}
