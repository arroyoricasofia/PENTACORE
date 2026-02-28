import Permission from '#models/permission'
import factory from '@adonisjs/lucid/factories'

export const PermissionFactory = factory
  .define(Permission, ({ faker }) => {
    const resource = faker.helpers.arrayElement([
      'user',
      'product',
      'category',
      'order',
      'warehouse',
      'inventory',
    ])
    const action = faker.helpers.arrayElement(['create', 'read', 'update', 'delete'])

    return {
      name: `${resource}:${action}`,
    }
  })
  .build()
