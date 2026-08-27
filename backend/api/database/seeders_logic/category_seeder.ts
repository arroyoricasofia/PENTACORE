import { BaseSeeder } from '@adonisjs/lucid/seeders'
import Category from '#models/category'
import SubCategory from '#models/sub_category'
import Attribute from '#models/attribute'
import AttributeValue from '#models/attribute_value'
import categoriesData from '../data/categories.json' with { type: 'json' }
import { type ProductUnit, type Measurement, ItemClass } from '@pentacore/models'
import { createSlug } from '@pentacore/utils'

export default class CategorySeeder extends BaseSeeder {
  async run() {
    for (const cat of categoriesData) {
      const category = await Category.updateOrCreate(
        { name: cat.name },
        {
          name: cat.name,
          measurement: cat.measurement as ProductUnit,
          itemClass: (cat.itemClass as ItemClass) ?? ItemClass.LIGHT,
          increment: (cat as { increment?: number }).increment ?? 1,
        }
      )

      // Seed SubCategories
      if (cat.subCategories) {
        for (const sub of cat.subCategories) {
          const slug = createSlug(`${cat.name} ${sub.name}`)
          await SubCategory.updateOrCreate(
            { slug },
            { name: sub.name, slug, categoryId: category.id }
          )
        }
      }

      // Seed Attributes & Values
      if (cat.attributes) {
        for (const attr of cat.attributes) {
          const attribute = await Attribute.updateOrCreate(
            { name: attr.name, categoryId: category.id },
            {
              name: attr.name,
              categoryId: category.id,
              measurement: (attr.measurement || null) as Measurement | null,
            }
          )

          for (const val of attr.values) {
            if (val) {
              await AttributeValue.updateOrCreate(
                { attributeId: attribute.id, value: val },
                { attributeId: attribute.id, value: val }
              )
            }
          }
        }
      }
    }
  }
}
