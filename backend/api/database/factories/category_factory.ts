import factory from '@adonisjs/lucid/factories'
import Category from '#models/category'
import { ProductUnit } from '@pentacore/models'

const measurements = Object.values(ProductUnit)

export const categoryNames = [
  'Marine Plywood',
  'Laminated Plywood',
  'Hardwood Plywood',
  'Softwood Plywood',
  'Structural Plywood',
  'Decorative Plywood',
  'PVC Edging',
  'Veneer Edging',
  'ABS Edging',
  'Melamine Edging',
]

export const CategoryFactory = factory
  .define(Category, ({ faker }) => {
    const name = faker.helpers.arrayElement(categoryNames)
    return {
      name,
      measurement: faker.helpers.arrayElement(measurements),
      path: `/categories/${name.toLowerCase().replace(/\s+/g, '-')}`,
    }
  })
  .build()
