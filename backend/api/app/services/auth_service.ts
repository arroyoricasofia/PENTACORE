import { type ChangePasswordRequest, type RegisterRequest } from '@pentacore/validators'
import User from '#models/user'
import { UserType } from '@pentacore/models/enums/user_type.js'
import { normalize } from '@pentacore/utils/normalize.js'
import { DateTime } from 'luxon'
import logger from '@adonisjs/core/services/logger'
import hash from '@adonisjs/core/services/hash'
import { Exception } from '@adonisjs/core/exceptions'

export class AuthService {
  async registerCustomer(request: RegisterRequest) {
    const user = await User.findBy('email', request.email)

    if (user) {
      logger.error('User already exists', user)
      throw Error('Email is already in use.')
    }

    const registerUser = await User.create({
      firstName: request.firstName,
      lastName: request.lastName,
      email: request.email,
      password: request.password,
      userType: UserType.CUSTOMER,
      normalizedUsername: normalize(request.firstName, request.lastName),
      lastLoginAt: DateTime.now(),
    })

    await registerUser.save()

    logger.info('user successfully created')
    return registerUser
  }

  async changePassword(email: string, request: ChangePasswordRequest) {
    logger.info('Change password request', request)
    const user = await User.findBy('email', email)

    if (!user) {
      logger.error('Invalid credentials')
      throw new Exception('Invalid credentials', { status: 400 })
    }

    if (!user.password) {
      logger.error(`User ${user.id} is logged in with OAuth`)
      throw new Exception('User is logged in with OAuth', { status: 400 })
    }

    const isPasswordValid = await hash.verify(user.password, request.password)

    if (!isPasswordValid) {
      logger.error('Passwords do not match')
      throw new Exception('Passwords do not match', { status: 400 })
    }

    user.password = request.newPassword
    await user.save()

    return true
  }

  async restore(userId: string) {
    logger.info('Restoring user', userId)

    const user = await User.findOrFail(userId)

    if (user.deletedAt === null) {
      logger.error(`User ${userId} is not deleted`)
      throw new Exception('User is not deleted', { status: 400 })
    }

    user.deletedAt = null
    await user.save()

    logger.info('Successfully restored user', userId)
  }
}
