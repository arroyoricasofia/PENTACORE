import User from '#models/user'
import type { HttpContext } from '@adonisjs/core/http'
import { DateTime } from 'luxon'
import logger from '@adonisjs/core/services/logger'
import {
  ChangePasswordRequestSchema,
  LoginRequestSchema,
  RegisterRequestSchema,
} from '@pentacore/validators'
import { inject } from '@adonisjs/core'
import { AuthService } from '#services/auth_service'
import { z } from 'zod'

@inject()
export default class AuthController {
  constructor(protected users: AuthService) {}
  async register({ request, response, auth }: HttpContext) {
    logger.info('Registering a new user', { request: request.body() })
    const validateRequest = RegisterRequestSchema.safeParse(request.body())

    if (!validateRequest.success) {
      logger.error('Invalid register request', validateRequest.error)
      return response.badRequest('Invalid register request')
    }

    const user = await this.users.registerCustomer(validateRequest.data)

    await auth.use('web').login(user, validateRequest.data.rememberMe)

    logger.info(`User ${user.normalizedUsername} registered successfully`)
    response.created({
      message: 'User registered successfully',
      user: user.serialize({
        fields: ['firstName', 'lastName', 'email', 'userType', 'normalizedUsername', ''],
      }),
    })
  }

  async login({ request, response, auth }: HttpContext) {
    logger.info('logging in user', request.body())
    const validateRequest = LoginRequestSchema.safeParse(request.body())

    if (!validateRequest.success) {
      logger.error('Invalid login request', validateRequest.error)
      return response.badRequest('Invalid login request')
    }

    const user = await User.verifyCredentials(
      validateRequest.data.email,
      validateRequest.data.password
    )

    await auth.use('web').login(user, validateRequest.data.rememberMe)

    user.lastLoginAt = DateTime.now()
    await user.save()

    logger.info(`User ${user.normalizedUsername} logged in`)
    response.ok({ message: 'User logged in successfully', user })
  }

  async me({ auth }: HttpContext) {
    const user = auth.use('web').getUserOrFail()
    logger.info(`Refreshing token for ${user.normalizedUsername}`)
    return user
  }

  async redirect({ ally, params }: HttpContext) {
    return ally.use(params.provider).redirect()
  }

  async status({ auth }: HttpContext) {
    const user = await auth.use('web').check() // never throws
    return {
      authenticated: auth.use('web').isAuthenticated,
      user: user ? auth.use('web').user : null,
    }
  }

  async callback({ ally, params, response }: HttpContext) {
    const provider = ally.use(params.provider)

    if (provider.accessDenied()) {
      return 'You have cancelled the login process'
    }

    if (provider.stateMisMatch()) {
      return 'We are unable to verify the request. Please try again'
    }

    if (provider.hasError()) {
      return provider.getError()
    }

    const providerUser = await provider.user()

    logger.info(`Providing callback for ${providerUser.name}`)
    response.ok({
      message: 'Successfully retrieved user social information',
      userSso: {
        userProviderId: providerUser.id,
        providerName: params.provider,
        email: providerUser.email,
        isEmailVerified: providerUser.emailVerificationState,
        name: providerUser.name,
        avatarUrl: providerUser.avatarUrl,
        accessToken: providerUser.token.token,
        expiresAt: providerUser.token.expiresAt,
      },
    })
  }

  async logout({ response, auth }: HttpContext) {
    logger.info('logout requested')

    await auth.use('web').logout()

    logger.info(`User logged out`)
    response.ok({ message: 'User logged out successfully' })
  }

  async changePassword({ request, response, auth }: HttpContext) {
    logger.info('Changing password for user:', auth.user!.normalizedUsername)
    const validateRequest = ChangePasswordRequestSchema.safeParse(request.body())

    if (!validateRequest.success) {
      logger.error('Invalid change password request', validateRequest.error)
      return response.badRequest('Invalid change password')
    }

    const success = await this.users.changePassword(auth.user!.email, validateRequest.data)
    if (success) {
      logger.info('Successfully changed password', auth.user!.normalizedUsername)
      return response.noContent()
    } else {
      logger.error('Unsuccessfully changed password')
      return response.internalServerError('Unsuccessfully changed password')
    }
  }

  async restore({ params, response }: HttpContext) {
    logger.info('restoring user', params.id)
    const validateId = z.uuid().safeParse(params.id)

    if (!validateId.success) {
      logger.error('Invalid change password request', validateId)
      return response.badRequest('Invalid change password')
    }

    logger.info('restoring user', validateId.data)
    await this.users.restore(validateId.data)
    logger.info('successfully restored user', validateId.data)
    return response.noContent()
  }
}
