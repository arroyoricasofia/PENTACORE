import User from '#models/user'
import CustomerProfile from '#models/customer_profile'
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
import { PROVIDER, UserType } from '@pentacore/models'
import env from '#start/env'
import { getNames, getRefreshToken } from '#helpers/providers_helper'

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

    let user
    try {
      user = await this.users.registerCustomer(validateRequest.data)
    } catch (error) {
      if (error instanceof Error && error.message === 'Email is already in use.') {
        return response.conflict({ message: 'Email is already in use.' })
      }
      throw error
    }

    await auth.use('web').login(user, validateRequest.data.rememberMe)

    logger.info(`User ${user.normalizedUsername} registered successfully`)
    response.created({
      message: 'User registered successfully',
      user: user.serialize({
        fields: ['firstName', 'lastName', 'email', 'userType', 'normalizedUsername'],
      }),
    })
  }

  async customerLogin({ request, response, auth }: HttpContext) {
    logger.info('logging in customer', request.body())
    const validateRequest = LoginRequestSchema.safeParse(request.body())

    if (!validateRequest.success) {
      logger.info(validateRequest.error)
      logger.error('Invalid login request', validateRequest.error)
      return response.badRequest('Invalid login request')
    }

    const user = await User.verifyCredentials(
      validateRequest.data.email,
      validateRequest.data.password
    )

    if (user.userType !== UserType.CUSTOMER) {
      logger.warn('Invalid customer login, employee tried to log in')
      return response.badRequest('This user is not a customer, register a new account')
    }

    await auth.use('web').login(user, validateRequest.data.rememberMe)

    user.lastLoginAt = DateTime.now()
    await user.save()

    logger.info(`User ${user.normalizedUsername} logged in`)
    response.ok({ message: 'User logged in successfully', user })
  }

  async rootLogin({ request, response, auth }: HttpContext) {
    logger.info('logging in root administrator', request.body())
    const validateRequest = LoginRequestSchema.safeParse(request.body())

    if (!validateRequest.success) {
      logger.info(validateRequest.error)
      logger.error('Invalid login request', validateRequest.error)
      return response.badRequest('Invalid login request')
    }

    const user = await User.verifyCredentials(
      validateRequest.data.email,
      validateRequest.data.password
    )

    if (user.userType !== UserType.EMPLOYEE) {
      logger.warn('Invalid root login')
      return response.badRequest('Invalid login request')
    }

    await auth.use('web').login(user, validateRequest.data.rememberMe)

    user.lastLoginAt = DateTime.now()
    await user.save()

    logger.info(`User ${user.normalizedUsername} logged in`)
    response.ok({ message: 'User logged in successfully', user })
  }

  async employeeLogin({ request, response, auth }: HttpContext) {
    logger.info('logging in employee', request.body())
    const validateRequest = LoginRequestSchema.safeParse(request.body())

    if (!validateRequest.success) {
      logger.info(validateRequest.error)
      logger.error('Invalid login request', validateRequest.error)
      return response.badRequest('Invalid login request')
    }

    const user = await User.verifyCredentials(
      validateRequest.data.email,
      validateRequest.data.password
    )

    if (user.userType !== UserType.EMPLOYEE) {
      logger.warn('Invalid employee login, customer tried to log in')
      return response.badRequest('Invalid login request')
    }

    await auth.use('web').login(user, validateRequest.data.rememberMe)

    user.lastLoginAt = DateTime.now()
    await user.save()

    logger.info(`User ${user.normalizedUsername} logged in`)
    response.ok({ message: 'User logged in successfully', user })
  }

  async redirect({ ally, params, response }: HttpContext) {
    logger.info('logging in redirect to the user', { provider: params.provider })
    const validateParams = z.enum(PROVIDER).safeParse(params.provider)

    if (!validateParams.success) {
      logger.error('Invalid provider', validateParams.error)
      return response.badRequest({ message: 'Invalid provider' })
    }

    return ally.use(validateParams.data).redirect()
  }

  async callback({ ally, auth, params, response }: HttpContext) {
    logger.info('logging in redirect to the user', { provider: params.provider })
    const validateParams = z.enum(PROVIDER).safeParse(params.provider)

    if (!validateParams.success) {
      logger.error('Invalid provider', validateParams.error)
      return response.badRequest({ message: 'Invalid provider' })
    }

    const providerName = validateParams.data
    const provider = ally.use(providerName)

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
    const { firstName, lastName } = getNames(providerName, providerUser.original)
    const refreshToken = getRefreshToken(providerUser.token)

    const user = await User.firstOrCreate(
      { email: providerUser.email! },
      {
        email: providerUser.email!,
        firstName,
        lastName,
        isEmailVerified: providerUser.emailVerificationState === 'verified',
        userType: UserType.CUSTOMER,
        password: null,
        contactNo: null,
      }
    )

    await CustomerProfile.firstOrCreate({ userId: user.id }, { userId: user.id })

    await user.related('providers').updateOrCreate(
      { providerName, userId: user.id },
      {
        userProviderId: providerUser.id,
        providerName,
        isEmailVerified: providerUser.emailVerificationState === 'verified',
        name: providerUser.name ?? null,
        avatarUrl: providerUser.avatarUrl ?? null,
        accessToken: providerUser.token.token,
        refreshToken,
        expiresAt: providerUser.token.expiresAt
          ? DateTime.fromJSDate(providerUser.token.expiresAt)
          : null,
        revokedAt: null,
      }
    )

    await auth.use('web').login(user, true)

    logger.info(`Providing callback for ${providerUser.name}`)
    return response.redirect(env.get('FRONTEND_URL') + '/')
  }

  async me({ auth }: HttpContext) {
    const user = auth.use('web').getUserOrFail()
    logger.info(`Refreshing token for ${user.normalizedUsername}`)
    return user
  }

  async status({ auth }: HttpContext) {
    const user = await auth.use('web').check() // never throws
    return {
      authenticated: auth.use('web').isAuthenticated,
      user: user ? auth.use('web').user : null,
    }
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

  async sendResetPasswordEmail({ params, response }: HttpContext) {
    logger.info('Sending change password email to user', params.email)
    const validateEmail = z.email().safeParse(params.email)

    if (!validateEmail.success) {
      logger.error('Invalid change password request', validateEmail.error)
      return response.badRequest('Invalid change password')
    }

    await this.users.sendResetPasswordEmail(validateEmail.data)
    logger.info('Successfully sent change password email to user', validateEmail.data)
    return response.noContent()
  }

  async resetPassword({ request, response }: HttpContext) {
    const { token, password } = request.only(['token', 'password'])

    const user = await User.findByOrFail('passwordResetToken', token)

    if (!user.passwordResetTokenExpiresAt || user.passwordResetTokenExpiresAt < DateTime.now()) {
      return response.badRequest({ message: 'Token has expired' })
    }

    user.password = password
    user.passwordResetToken = null
    user.passwordResetTokenExpiresAt = null
    await user.save()

    return response.ok({ message: 'Password reset successfully' })
  }

  async validateResetToken({ request, response }: HttpContext) {
    const token = request.qs().token as string

    if (!token) {
      return response.badRequest({ message: 'Token is required' })
    }

    const user = await User.findBy('passwordResetToken', token)

    if (!user) {
      return response.notFound({ message: 'Invalid token' })
    }

    if (!user.passwordResetTokenExpiresAt || user.passwordResetTokenExpiresAt < DateTime.now()) {
      return response.gone({ message: 'Token has expired' })
    }

    return response.ok({ message: 'Token is valid' })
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
