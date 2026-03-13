import factory from '@adonisjs/lucid/factories'
import Product from '#models/product'
import { CategoryFactory } from './category_factory.js'
import { SubCategoryFactory } from './sub_category_factory.js'

export const ProductFactory = factory
  .define(Product, ({ faker }) => {
    const name = faker.commerce.productName()
    return {
      name,
      description: faker.commerce.productDescription(),
      defaultVariationId: null as any,
      thumbnailImageId: null,
      associatedVariationId: null,
    }
  })
  .relation('category', () => CategoryFactory)
  .relation('subCategory', () => SubCategoryFactory)
  .build()
