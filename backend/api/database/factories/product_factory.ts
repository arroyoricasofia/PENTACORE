import factory from '@adonisjs/lucid/factories'
import Product from '#models/product'
import { Measurement } from '@pentacore/models'
import { CategoryFactory } from './category_factory.js'
import { SubCategoryFactory } from './sub_category_factory.js'

const measurements = Object.values(Measurement)

export const ProductFactory = factory
  .define(Product, ({ faker }) => {
    const name = faker.commerce.productName()
    return {
      name,
      description: faker.commerce.productDescription(),
      measurement: faker.helpers.arrayElement(measurements),
      defaultVariationId: null as any,
      thumbnailImageId: null,
      associatedVariationId: null,
    }
  })
  .relation('category', () => CategoryFactory)
  .relation('subCategory', () => SubCategoryFactory)
  .build()
