import factory from '@adonisjs/lucid/factories'
import Attribute from '#models/attribute'
import { Measurement } from '@pentacore/models'
import { CategoryFactory } from './category_factory.js'

const measurements = Object.values(Measurement)

export const AttributeFactory = factory
  .define(Attribute, ({ faker }) => {
    return {
      name: faker.helpers.arrayElement(['Color', 'Size', 'Weight', 'Material', 'Brand']),
      measurement: faker.helpers.arrayElement(measurements),
    }
  })
  .relation('category', () => CategoryFactory)
  .build()
