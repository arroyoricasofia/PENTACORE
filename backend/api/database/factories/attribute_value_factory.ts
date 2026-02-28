import factory from '@adonisjs/lucid/factories'
import AttributeValue from '#models/attribute_value'
import { AttributeFactory } from './attribute_factory.js'

export const AttributeValueFactory = factory
  .define(AttributeValue, ({ faker }) => {
    return {
      value: faker.helpers.arrayElement([
        'Red',
        'Blue',
        'Green',
        'Black',
        'White',
        'Small',
        'Medium',
        'Large',
        'XL',
        'XXL',
        '500g',
        '1kg',
        '2kg',
        'Cotton',
        'Polyester',
      ]),
    }
  })
  .relation('attribute', () => AttributeFactory)
  .build()
