import factory from '@adonisjs/lucid/factories'
import SubCategory from '#models/sub_category'

export const SubCategoryFactory = factory
  .define(SubCategory, ({ faker }) => {
    const name = faker.commerce.productAdjective() + ' ' + faker.commerce.department()
    return {
      name,
    }
  })
  .build()
