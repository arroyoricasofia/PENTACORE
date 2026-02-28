import factory from '@adonisjs/lucid/factories'
import Budgeting from '#models/budgeting'
import { BudgetingCategory, BudgetingType, BudgetingValueType } from '@pentacore/models'

const categories = Object.values(BudgetingCategory)
const types = Object.values(BudgetingType)
const valueTypes = Object.values(BudgetingValueType)

export const BudgetingFactory = factory
  .define(Budgeting, ({ faker }) => {
    return {
      name: faker.finance.accountName(),
      amount: faker.datatype.boolean()
        ? faker.number.float({ min: 1000, max: 500000, fractionDigits: 2 })
        : null,
      category: faker.helpers.arrayElement(categories),
      value: faker.helpers.arrayElement(valueTypes),
      type: faker.helpers.arrayElement(types),
      minValue: faker.number.float({ min: 100, max: 1000, fractionDigits: 2 }),
      maxValue: faker.number.float({ min: 1001, max: 100000, fractionDigits: 2 }),
      description: faker.lorem.sentence(),
    }
  })
  .build()
