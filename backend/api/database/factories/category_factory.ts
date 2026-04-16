import factory from '@adonisjs/lucid/factories'
import Category from '#models/category'
import { ProductUnit } from '@pentacore/models'

const measurements = Object.values(ProductUnit)

export const categoryNames = [
  'MDF Board',
  'Particle Board',
  'HDF Board',
  'OSB Board',
  'Blockboard',
  'Hardboard',
  'Melamine Board',
  'Veneer Board',
  'Laminates',
  'Acrylic Sheets',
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
