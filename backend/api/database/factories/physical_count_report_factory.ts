import factory from '@adonisjs/lucid/factories'
import PhysicalCountReport from '#models/physical_count_report'
import { PhysicalCountReportStatus } from '@pentacore/models'
import { DateTime } from 'luxon'
import { UserFactory } from './user_factory.js'

const statuses = Object.values(PhysicalCountReportStatus)

export const PhysicalCountReportFactory = factory
  .define(PhysicalCountReport, ({ faker }) => {
    const opening = DateTime.fromJSDate(faker.date.recent())
    return {
      warehouseId: null as any, // set manually in seeder
      note: faker.lorem.sentence(),
      status: faker.helpers.arrayElement(statuses),
      date: DateTime.fromJSDate(faker.date.recent()),
      openingTime: opening,
      closingTime: opening.plus({ hours: faker.number.int({ min: 1, max: 8 }) }),
    }
  })
  .relation('creator', () => UserFactory)
  .relation('counter', () => UserFactory)
  .build()
