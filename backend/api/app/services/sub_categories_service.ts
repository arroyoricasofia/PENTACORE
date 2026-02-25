import logger from '@adonisjs/core/services/logger'
import SubCategory from '#models/sub_category'
import { normalize } from '@pentacore/utils'
import cache from '@adonisjs/cache/services/main'

export default class SubCategoriesService {
  async getCategorySubCategories(categoryId: number) {
    logger.info('Grabbing Category Sub Categories', { categoryId })
    return cache.getOrSet({
      key: 'categories_tree',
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

  async createSubCategory(name: string, categoryId: number) {
    logger.info('Creating Sub Category', { name, categoryId })
    const subCategory = await SubCategory.create({
      name: name,
      categoryId: categoryId,
      slug: normalize(name),
    })

    if (!subCategory) {
      logger.error('Failed to Create Sub Category', { name, categoryId })
      throw new Error('Failed to create sub category')
    }
    logger.info('Subcategory created successfully', { subCategoryId: subCategory.id })
    return subCategory.serialize()
  }

  async updateSubCategoryName(id: number, name: string) {
    logger.info('Updating Sub Category Name', { id, name })
    const subCategory = await SubCategory.find(id)
    if (!subCategory) {
      logger.error('Sub Category Not Found', { id })
      throw new Error('Sub Category not found')
    }

    subCategory.name = name
    subCategory.slug = normalize(name)
    await subCategory.save()
    logger.info('Sub Category Updated Successfully', { id })
    return subCategory
  }

  async deleteSubCategory(id: number) {
    logger.info('Deleting Sub Category', { id })
    const subCategory = await SubCategory.find(id)
    if (!subCategory) {
      logger.error('Sub Category Not Found', { id })
      return Error('Sub Category not found')
    }
    await subCategory.delete()
    logger.info('Sub Category Deleted Successfully', { id })
    return true
  }
}
