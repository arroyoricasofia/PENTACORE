import factory from '@adonisjs/lucid/factories'
import ReturnPolicy from '#models/return_policy'

export const ReturnPolicyFactory = factory
  .define(ReturnPolicy, ({ faker }) => {
    return {
      name: `${faker.commerce.productAdjective()} Return Policy ${faker.string.alphanumeric(4)}`,
      content: faker.lorem.sentence(),
    }
  })
  .build()
