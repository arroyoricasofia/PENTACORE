import factory from '@adonisjs/lucid/factories'
import PhysicalCountReportItem from '#models/physical_count_report_item'
import { InventoryReportTime } from '@pentacore/models'
import { PhysicalCountReportFactory } from './physical_count_report_factory.js'
import { VariationFactory } from './variation_factory.js'

const reportTimes = Object.values(InventoryReportTime)

export const PhysicalCountReportItemFactory = factory
  .define(PhysicalCountReportItem, ({ faker }) => {
    return {
      time: faker.helpers.arrayElement(reportTimes),
      good: faker.number.int({ min: 0, max: 500 }),
      semiDamaged: faker.number.int({ min: 0, max: 50 }),
      damaged: faker.number.int({ min: 0, max: 20 }),
    }
  })
  .relation('report', () => PhysicalCountReportFactory)
  .relation('variation', () => VariationFactory)
  .build()
