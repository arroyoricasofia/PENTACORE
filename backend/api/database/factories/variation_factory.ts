import factory from '@adonisjs/lucid/factories'
import Variation from '#models/variation'
import { ProductFactory } from './product_factory.js'

export const VariationFactory = factory
  .define(Variation, ({ faker }) => {
    const name = faker.commerce.productName()
    return {
      name,
      sku: faker.string.alphanumeric(10).toUpperCase(),
      isAvailable: faker.datatype.boolean({ probability: 0.85 }),
      price: Number.parseFloat(faker.commerce.price({ min: 100, max: 10000 })),
      srp: Number.parseFloat(faker.commerce.price({ min: 100, max: 12000 })),
      imageId: null,
      forReview: faker.datatype.boolean({ probability: 0.1 }),
    }
  })
  .relation('product', () => ProductFactory)
  .build()
