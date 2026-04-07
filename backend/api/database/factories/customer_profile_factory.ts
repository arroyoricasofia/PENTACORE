import factory from '@adonisjs/lucid/factories'
import CustomerProfile from '#models/customer_profile'
import { DeliveryMethod, PaymentMethod } from '@pentacore/models'
import { UserFactory } from './user_factory.js'

const deliveryMethods = Object.values(DeliveryMethod)
const paymentMethods = Object.values(PaymentMethod)

export const CustomerProfileFactory = factory
  .define(CustomerProfile, ({ faker }) => {
    return {
      companyName: faker.datatype.boolean() ? faker.company.name() : null,
      defaultDeliveryMethod: faker.helpers.arrayElement([...deliveryMethods, null]),
      defaultPaymentMethod: faker.helpers.arrayElement([...paymentMethods, null]),
      xenditCustomerId: '',
    }
  })
  .relation('user', () => UserFactory)
  .build()
