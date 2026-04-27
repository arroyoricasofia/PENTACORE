import User from '#models/user'
import type { HttpContext } from '@adonisjs/core/http'
import { DateTime } from 'luxon'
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
import { parseError } from '#helpers/error_narrowing'

@inject()
export default class AuthController {
  constructor(protected users: AuthService) {}
  async register({ logger, request, response, auth }: HttpContext) {
    logger.trace('Registering a new user', { request: request.body() })
    const validateRequest = RegisterRequestSchema.safeParse(request.body())

    if (!validateRequest.success) {
      logger.error('Invalid register request', validateRequest.error)
      return response.badRequest({
        message: 'Invalid register request',
        errors: validateRequest.error.issues,
      })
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

    await user.load('customerProfile', (profile) => {
      profile.preload('shippingAddress')
      profile.preload('billingAddress')
    })

    logger.trace(`User ${user.normalizedUsername} registered successfully`)
    response.created({
      message: 'User registered successfully',
      user: user.serialize({
        fields: [
          'id',
          'firstName',
          'lastName',
          'email',
          'userType',
          'normalizedUsername',
          'contactNo',
        ],
      }),
    })
  }

  async customerLogin({ logger, request, response, auth }: HttpContext) {
    logger.info('logging in customer', { email: request.input('email') })
    const validateRequest = LoginRequestSchema.safeParse(request.body())

    if (!validateRequest.success) {
      logger.error('Invalid login request', validateRequest.error)
      return response.badRequest({
        message: 'Invalid login request',
        errors: validateRequest.error.issues,
      })
    }

    try {
      const user = await User.verifyCredentials(
        validateRequest.data.email,
        validateRequest.data.password
      )

      if (user.userType !== UserType.CUSTOMER && user.userType !== UserType.ROOT) {
        logger.warn('Invalid customer login, employee tried to log in', {
          email: validateRequest.data.email,
        })
        return response.badRequest({
          message: 'Login failed',
          error: 'This user is not a customer, register a new account',
        })
      }

      await auth.use('web').login(user, validateRequest.data.rememberMe)
      await user.load('customerProfile', (profile) => {
        profile.preload('shippingAddress')
        profile.preload('billingAddress')
      })
      await user.load('roles', (role) => {
        role.preload('permissions')
      })

      user.lastLoginAt = DateTime.now()
      await user.save()

      logger.info(`User ${user.normalizedUsername} logged in`)
      const accessContext = await AuthService.getAccessContext(user.id, user.userType)
      return response.ok({ message: 'User logged in successfully', user, accessContext })
    } catch (error) {
      const parsedError = parseError(error)
      logger.error('Login failed with error:', {
        message: parsedError.message,
        code: parsedError.code,
      })
      return response.badRequest({
        message: 'Login failed',
        error: parsedError.message,
        code: parsedError.code,
        debug:
          'Confirm your email and password. Customers must use an account created via the Store registration.',
      })
    }
  }

  async rootLogin({ logger, request, response, auth }: HttpContext) {
    logger.info('logging in root administrator', { email: request.input('email') })
    const validateRequest = LoginRequestSchema.safeParse(request.body())

    if (!validateRequest.success) {
      logger.warn('Invalid login request', validateRequest.error)
      return response.badRequest({
        message: 'Invalid login request',
        errors: validateRequest.error.issues,
      })
    }

    try {
      const user = await User.verifyCredentials(
        validateRequest.data.email,
        validateRequest.data.password
      )

      if (user.userType !== UserType.ROOT) {
        logger.warn('Invalid root login', { email: validateRequest.data.email })
        return response.badRequest({
          message: 'Login failed',
          error: 'User is not a root administrator',
        })
      }

      await auth.use('web').login(user, validateRequest.data.rememberMe)
      await user.load('roles', (role) => {
        role.preload('permissions')
      })

      user.lastLoginAt = DateTime.now()
      await user.save()

      logger.info(`User ${user.normalizedUsername} logged in`)
      return response.ok({ message: 'User logged in successfully', user })
    } catch (error) {
      const parsedError = parseError(error)
      logger.error('Login failed with error:', {
        message: parsedError.message,
        code: parsedError.code,
      })
      return response.badRequest({
        message: 'Login failed',
        error: parsedError.message,
        code: parsedError.code,
      })
    }
  }

  async employeeLogin({ logger, request, response, auth }: HttpContext) {
    logger.info('logging in employee', { email: request.input('email') })
    const validateRequest = LoginRequestSchema.safeParse(request.body())

    if (!validateRequest.success) {
      logger.warn('Invalid login request', validateRequest.error)
      return response.badRequest({
        message: 'Invalid login request',
        errors: validateRequest.error.issues,
      })
    }

    try {
      logger.info('Attempting login', { email: validateRequest.data.email })
      const initialUser = await User.findBy('email', validateRequest.data.email)
      if (initialUser) {
        logger.info('User found in DB', {
          email: initialUser.email,
          hashPrefix: initialUser.password?.substring(0, 20),
          userType: initialUser.userType,
        })
      } else {
        logger.warn('User NOT found in DB', { email: validateRequest.data.email })
      }

      const user = await User.verifyCredentials(
        validateRequest.data.email,
        validateRequest.data.password
      )

      logger.info('User authenticated', { email: user.email, userType: user.userType })

      if (user.userType !== UserType.EMPLOYEE && user.userType !== UserType.ROOT) {
        logger.warn('Invalid employee login type', { email: user.email, actualType: user.userType })
        return response.badRequest({
          message: `This user is a ${user.userType}. Only employees can log in here.`,
        })
      }

      await auth.use('web').login(user, validateRequest.data.rememberMe)
      await user.load('roles', (role) => {
        role.preload('permissions')
      })
      await user.load('warehouses')

      user.lastLoginAt = DateTime.now()
      await user.save()

      logger.info(`User ${user.normalizedUsername} logged in`)
      const accessContext = await AuthService.getAccessContext(user.id, user.userType)
      return response.ok({ message: 'User logged in successfully', user, accessContext })
    } catch (error) {
      const parsedError = parseError(error)
      logger.error('Login failed with error:', {
        message: parsedError.message,
        code: parsedError.code,
      })
      return response.badRequest({
        message: 'Login failed',
        error: parsedError.message,
        code: parsedError.code,
        debug:
          'Confirm your email and password. Use testadmin@pentacore.com / password for verification.',
      })
    }
  }

  async redirect({ logger, ally, params, response }: HttpContext) {
    logger.info('logging in redirect to the user', { provider: params.provider })
    const validateParams = z.enum(PROVIDER).safeParse(params.provider)

    if (!validateParams.success) {
      logger.error('Invalid provider', validateParams.error)
      return response.badRequest({
        message: 'Invalid provider',
        errors: validateParams.error.issues,
      })
    }

    return ally.use(validateParams.data).redirect()
  }

  async callback({ logger, ally, auth, params, response }: HttpContext) {
    logger.info('logging in redirect to the user', { provider: params.provider })
    const validateParams = z.enum(PROVIDER).safeParse(params.provider)

    if (!validateParams.success) {
      logger.error('Invalid provider', validateParams.error)
      return response.badRequest({
        message: 'Invalid provider',
        errors: validateParams.error.issues,
      })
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

    await this.users.ensureCustomerProfileWithXendit(user)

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
    await user.load('roles', (role) => {
      role.preload('permissions')
    })

    logger.info(`Providing callback for ${providerUser.name}`)
    return response.redirect(env.get('FRONTEND_URL') + '/')
  }

  async me({ logger, auth }: HttpContext) {
    const user = auth.use('web').getUserOrFail()
    await user.load('customerProfile', (profile) => {
      profile.preload('shippingAddress')
      profile.preload('billingAddress')
    })
    await user.load('roles', (role) => {
      role.preload('permissions')
    })
    await user.load('warehouses')
    logger.info(`Refreshing token for ${user.normalizedUsername}`)
    const accessContext = await AuthService.getAccessContext(user.id, user.userType)
    return { ...user.serialize(), accessContext }
  }

  async status({ auth }: HttpContext) {
    const check = await auth.use('web').check() // never throws
    const isAuthenticated = auth.use('web').isAuthenticated
    const user = check ? auth.use('web').user : null

    if (user) {
      await user.load('customerProfile', (profile) => {
        profile.preload('shippingAddress')
        profile.preload('billingAddress')
      })
      await user.load('roles', (role) => {
        role.preload('permissions')
      })
      await user.load('warehouses')

      const accessContext = await AuthService.getAccessContext(user.id, user.userType)
      return { authenticated: isAuthenticated, user, accessContext }
    }

    return { authenticated: false, user: null, accessContext: null }
  }

  async logout({ logger, response, auth }: HttpContext) {
    logger.info('logout requested')

    await auth.use('web').logout()

    logger.info(`User logged out`)
    response.ok({ message: 'User logged out successfully' })
  }

  async changePassword({ logger, request, response, auth }: HttpContext) {
    logger.info('Changing password for user:', auth.user!.normalizedUsername)
    const validateRequest = ChangePasswordRequestSchema.safeParse(request.body())

    if (!validateRequest.success) {
      logger.error('Invalid change password request', validateRequest.error)
      return response.badRequest({
        message: 'Invalid change password',
        errors: validateRequest.error.issues,
      })
    }

    const success = await this.users.changePassword(auth.user!.email, validateRequest.data)
    if (success) {
      logger.info('Successfully changed password', auth.user!.normalizedUsername)
      return response.noContent()
    } else {
      logger.warn('Unsuccessfully changed password')
      return response.internalServerError('Unsuccessfully changed password')
    }
  }

  async sendResetPasswordEmail({ logger, params, response }: HttpContext) {
    logger.info('Sending change password email to user', params.email)
    const validateEmail = z.email().safeParse(params.email)

    if (!validateEmail.success) {
      logger.warn('Invalid email format for password reset', validateEmail.error)
      return response.badRequest({
        message: 'Invalid email format for password reset',
        errors: validateEmail.error.issues,
      })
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

  async restore({ logger, auth, params, response }: HttpContext) {
    logger.info('restoring user', params.id)
    const user = auth.use('web').getUserOrFail()
    if (user.userType !== UserType.ROOT) {
      return response.forbidden({ message: 'Only root administrators can restore users' })
    }

    const validateId = z.uuid().safeParse(params.id)

    if (!validateId.success) {
      logger.warn('Invalid user ID format for restore', validateId.error)
      return response.badRequest({
        message: 'Invalid user ID format for restore',
        errors: validateId.error.issues,
      })
    }

    logger.info('restoring user', validateId.data)
    await this.users.restore(validateId.data)
    logger.info('successfully restored user', validateId.data)
    return response.noContent()
  }
}
