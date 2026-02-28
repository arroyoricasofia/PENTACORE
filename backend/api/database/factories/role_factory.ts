import factory from '@adonisjs/lucid/factories'
import Role from '#models/role'

export const RoleFactory = factory
  .define(Role, ({ faker }) => {
    return {
      roleName: faker.helpers.arrayElement([
        'admin',
        'warehouse_manager',
        'warehouse_staff',
        'customer',
        'supplier',
      ]),
    }
  })
  .build()
