import factory from '@adonisjs/lucid/factories'
import ReturnPolicy from '#models/return_policy'

export const ReturnPolicyFactory = factory
  .define(ReturnPolicy, ({ faker }) => {
    return {
      name: faker.commerce.productAdjective() + ' Return Policy',
      content: faker.lorem.sentence(),
    }
  })
  .build()
