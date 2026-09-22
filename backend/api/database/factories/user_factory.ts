import factory from '@adonisjs/lucid/factories'
import User from '#models/user'
import { UserType, WarehouseScope } from '@pentacore/models'
import hash from '@adonisjs/core/services/hash'
import { DateTime } from 'luxon'

const userTypes = Object.values(UserType)
const warehouseScopes = Object.values(WarehouseScope)

export const UserFactory = factory
  .define(User, async ({ faker }) => {
    const firstName = faker.person.firstName()
    const lastName = faker.person.lastName()
    const isEmailVerified = faker.datatype.boolean()

    return {
      email: faker.internet.email({ firstName, lastName }),
      password: await hash.use('scrypt').make('password'),
      isEmailVerified,
      emailVerifiedAt: isEmailVerified ? DateTime.fromJSDate(faker.date.past()) : null,
      userType: faker.helpers.arrayElement(userTypes),
      firstName,
      lastName,
      normalizedUsername: `${firstName.toLowerCase()}_${lastName.toLowerCase()}`,
      contactNo: faker.helpers.replaceSymbols('0917#######'),
      warehouseScope: faker.helpers.arrayElement([...warehouseScopes, null]),
      isActive: faker.datatype.boolean({ probability: 0.85 }),
      lastLoginAt: faker.datatype.boolean() ? DateTime.fromJSDate(faker.date.recent()) : null,
    }
  })
  .state('admin', (user) => {
    user.userType = UserType.EMPLOYEE
    user.isActive = true
    user.isEmailVerified = true
    user.emailVerifiedAt = DateTime.now()
  })
  .state('customer', (user) => {
    user.userType = UserType.CUSTOMER
  })
  .state('warehouse_specific_employee', (user) => {
    user.userType = UserType.EMPLOYEE
    user.warehouseScope = WarehouseScope.SPECIFIC
    user.isActive = true
    user.isEmailVerified = true
    user.emailVerifiedAt = DateTime.now()
  })
  .build()
