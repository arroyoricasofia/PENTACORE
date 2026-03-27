import logger from '@adonisjs/core/services/logger'
import db from '@adonisjs/lucid/services/db'
import User from '#models/user'
import { UserType } from '@pentacore/models'
import { randomUUID } from 'node:crypto'
import {
  type GuestCustomerCreateRequest,
  type GuestCustomerUpdateRequest,
  type GuestCustomerIndexRequest,
} from '@pentacore/validators'

export class GuestCustomersService {
  async index(payload: GuestCustomerIndexRequest) {
    logger.info('Retrieving guest customers list')

    const query = User.query()
      .select('id', 'firstName', 'lastName', 'contactNo')
      .where('userType', UserType.GUEST_CUSTOMER)

    if (payload.query) {
      query.where((q) => {
        q.whereILike('firstName', `%${payload.query}%`)
          .orWhereILike('lastName', `%${payload.query}%`)
          .orWhereILike('contactNo', `%${payload.query}%`)
      })
    }

    query.orderBy('firstName', 'asc')

    return await query.paginate(payload.page, payload.pageSize)
  }

  async store(payload: GuestCustomerCreateRequest) {
    logger.info('Creating new guest customer')

    const userEmail = payload.email || `guest_${randomUUID()}@noreply.com`

    return await db.transaction(async (trx) => {
      const user = new User()
      user.useTransaction(trx)
      user.fill({
        firstName: payload.firstName,
        lastName: payload.lastName,
        contactNo: payload.contactNo || null,
        email: userEmail,
        password: null,
        userType: UserType.GUEST_CUSTOMER,
        isEmailVerified: false,
        isActive: true,
      })
      await user.save()

      await user.related('customerProfile').create({})

      if (payload.socials && payload.socials.length > 0) {
        await user.related('customerSocials').createMany(payload.socials)
      }

      await user.load('customerSocials')
      await user.load('customerProfile')

      logger.info('Successfully created guest customer', { userId: user.id })
      return user
    })
  }

  async update(id: string, payload: GuestCustomerUpdateRequest) {
    logger.info(`Updating guest customer id: ${id}`)

    return await db.transaction(async (trx) => {
      const user = await User.findOrFail(id, { client: trx })

      if (payload.firstName !== undefined) user.firstName = payload.firstName
      if (payload.lastName !== undefined) user.lastName = payload.lastName
      if (payload.email !== undefined) user.email = payload.email || user.email
      if (payload.contactNo !== undefined) user.contactNo = payload.contactNo || null

      await user.save()

      await user.load('customerSocials')
      await user.load('customerProfile')

      logger.info('Successfully updated guest customer', { userId: user.id })
      return user
    })
  }

  async show(id: string) {
    logger.info(`Retrieving guest customer id: ${id}`)

    const user = await User.query()
      .where('id', id)
      .where('userType', UserType.GUEST_CUSTOMER)
      .preload('customerProfile')
      .preload('customerSocials')
      .firstOrFail()

    logger.info(`Successfully retrieved guest customer id: ${id}`)
    return user
  }

  async destroy(id: string) {
    logger.info(`Deleting guest customer id: ${id}`)

    const user = await User.query()
      .where('id', id)
      .where('userType', UserType.GUEST_CUSTOMER)
      .firstOrFail()

    await user.softDelete()
    logger.info(`Successfully deleted guest customer id: ${id}`)
  }
}
