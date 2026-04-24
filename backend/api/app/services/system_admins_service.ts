import { type CreateSystemAdminRequest } from '@pentacore/validators'
import logger from '@adonisjs/core/services/logger'
import { UserType } from '@pentacore/models'
import { normalize } from '@pentacore/utils'
import { DateTime } from 'luxon'
import User from '#models/user'
import crypto from 'node:crypto'
import db from '@adonisjs/lucid/services/db'
import { Exception } from '@adonisjs/core/exceptions'

export class SystemAdminsService {
  async index(page: number = 1, pageSize: number = 10) {
    return User.query()
      .where('userType', UserType.SYSTEM_ADMIN)
      .select(['firstName', 'lastName', 'email', 'id', 'createdAt'])
      .orderBy('created_at', 'desc')
      .paginate(page, pageSize)
  }

  async show(userId: string) {
    return await User.query()
      .where('id', userId)
      .andWhere('userType', UserType.SYSTEM_ADMIN)
      .firstOrFail()
  }

  async store(request: CreateSystemAdminRequest) {
    logger.info('Creating new system administrator', request)

    const existingUser = await User.query().where('email', request.email).select('email').first()

    if (existingUser) {
      logger.error('User already exists', existingUser)
      throw new Exception('User already exists', { status: 400 })
    }

    const trx = await db.transaction()

    try {
      const password = crypto.randomBytes(8).toString('base64url')

      const user = await User.create(
        {
          firstName: request.firstName,
          lastName: request.lastName,
          email: request.email,
          password: password,
          userType: UserType.SYSTEM_ADMIN,
          normalizedUsername: normalize(request.firstName, request.lastName),
          lastLoginAt: DateTime.now(),
        },
        { client: trx }
      )

      await trx.commit()

      logger.info('User created successfully', user)
      return {
        ...user.serialize(),
        password: password,
      }
    } catch (error) {
      await trx.rollback()
      logger.error('Failed to create user', error)
      throw error
    }
  }

  async resetPassword(userId: string) {
    logger.info('Retrieving system administrator')
    const admin = await User.query()
      .where('id', userId)
      .andWhere('userType', UserType.SYSTEM_ADMIN)
      .firstOrFail()

    const password = crypto.randomBytes(8).toString('base64url')

    admin.password = password
    await admin.save()
    return password
  }

  async delete(userId: string) {
    logger.info('Deleting system administrator', { userId })
    const admin = await User.query()
      .where('id', userId)
      .andWhere('userType', UserType.SYSTEM_ADMIN)
      .firstOrFail()

    await admin.delete()
  }
}
