import factory from '@adonisjs/lucid/factories'
import ProductImage from '#models/product_image'

export const ProductImageFactory = factory
  .define(ProductImage, ({ faker }) => {
    return {
      imageUrl: faker.image.url(),
      order: faker.number.int({ min: 1, max: 10 }),
    }
  })
  .build()
