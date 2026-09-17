import User from '#models/user'
import type { HttpContext } from '@adonisjs/core/http'
import { DateTime } from 'luxon'
import {
  adminRemoveTwoFactorSchema,
  ChangePasswordRequestSchema,
  LoginRequestSchema,
  RegisterRequestSchema,
  twoFactorChallengeSchema,
  twoFactorCodeSchema,
} from '@pentacore/validators'
import { inject } from '@adonisjs/core'
import { AuthService } from '#services/auth_service'
import { z } from 'zod'
import { PermissionAction, PROVIDER, UserType } from '@pentacore/models'
import env from '#start/env'
import { getNames, getRefreshToken } from '#helpers/providers_helper'
import { parseError } from '#helpers/error_narrowing'
import TwoFactorService from '#services/two_factor_service'
import { UserLoginsService } from '#services/user_logins_service'
import AuditService from '#services/audit_service'
import {
  checkLoginThrottle,
  recordLoginFailure,
  resetLoginThrottle,
  checkTwoFaThrottle,
  recordTwoFaFailure,
  resetTwoFaThrottle,
} from '#helpers/login_throttle'

@inject()
export default class AuthController {
  constructor(
    protected users: AuthService,
    protected twoFactor: TwoFactorService,
    protected userLogins: UserLoginsService,
    protected audit: AuditService
  ) {}
  async register({ logger, request, response, auth }: HttpContext) {
    logger.trace('Registering a new user', { request: request.body() })
    const validateRequest = RegisterRequestSchema.safeParse(request.body())

    if (!validateRequest.success) {
      logger.error('Invalid register request', validateRequest.error.message)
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

  async checkEmail({ request, response }: HttpContext) {
    const email = request.input('email')
    if (!email) {
      return response.badRequest({ message: 'Email is required' })
    }

    const user = await User.findBy('email', email)
    if (user && user.userType !== UserType.GUEST_CUSTOMER) {
      return response.ok({ available: false })
    }

    return response.ok({ available: true })
  }

  async customerLogin(ctx: HttpContext) {
    const { logger, request, response, auth, session } = ctx
    logger.info('logging in customer', { email: request.input('email') })
    const validateRequest = LoginRequestSchema.safeParse(request.body())

    if (!validateRequest.success) {
      logger.error('Invalid login request', validateRequest.error.message)
      return response.badRequest({
        message: 'Invalid login request',
        errors: validateRequest.error.issues,
      })
    }

    const isBlocked = await checkLoginThrottle(
      validateRequest.data.email,
      'customer_employee',
      response
    )
    if (isBlocked) {
      const attemptedUser = await User.findBy('email', validateRequest.data.email)
      await this.userLogins.record({
        userId: attemptedUser?.id ?? null,
        status: 'blocked',
        failureReason: 'LOGIN_ATTEMPT_TIMEOUT',
        ctx,
      })
      return
    }

    try {
      // Pre-check: detect OAuth-only accounts before verifyCredentials touches the null password column.
      const existingUser = await User.findBy('email', validateRequest.data.email)
      if (existingUser && existingUser.password === null) {
        const oauthProvider = await existingUser.related('providers').query().first()
        if (oauthProvider) {
          logger.warn('Customer attempted password login on OAuth-only account', {
            email: validateRequest.data.email,
            provider: oauthProvider.providerName,
          })
          await this.userLogins.record({
            userId: existingUser.id,
            status: 'blocked',
            failureReason: 'OAUTH_ONLY_ACCOUNT',
            ctx,
          })
          return response.badRequest({
            message: 'Incorrect Email or Password',
            error: `This account was created using ${oauthProvider.providerName} login. Please continue with ${oauthProvider.providerName}, or use "Forgot Password" to set a password.`,
            code: 'E_OAUTH_ACCOUNT',
            provider: oauthProvider.providerName,
          })
        }
      }

      const user = await User.verifyCredentials(
        validateRequest.data.email,
        validateRequest.data.password
      )

      await resetLoginThrottle(validateRequest.data.email, 'customer_employee')

      if (
        user.userType !== UserType.CUSTOMER &&
        user.userType !== UserType.ROOT &&
        user.userType !== UserType.SYSTEM_ADMIN
      ) {
        logger.warn('Invalid customer login, employee tried to log in', {
          email: validateRequest.data.email,
        })
        await this.userLogins.record({
          userId: user.id,
          status: 'blocked',
          failureReason: 'INVALID_USER_TYPE',
          ctx,
        })
        return response.badRequest({
          message: 'Incorrect Email or Password',
          error: 'This user is not a customer, register a new account',
        })
      }

      if (user.isTwoFactorEnabled) {
        session.regenerate()
        session.put('two_factor_user_id', user.id)
        await this.userLogins.record({
          userId: user.id,
          status: 'mfa_challenged',
          ctx,
        })
        return response.ok({ requiresTwoFactor: true })
      }

      session.forget('two_factor_user_id')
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

      await this.userLogins.record({
        userId: user.id,
        status: 'success',
        ctx,
      })

      logger.info(`User ${user.normalizedUsername} logged in`)
      const accessContext = await AuthService.getAccessContext(user.id, user.userType)
      return response.ok({ message: 'User logged in successfully', user, accessContext })
    } catch (error) {
      const parsedError = parseError(error)
      logger.error('Login failed with error:', {
        message: parsedError.message,
        code: parsedError.code,
      })

      const attemptedUser = await User.findBy('email', validateRequest.data.email)
      const failResult = await recordLoginFailure(
        validateRequest.data.email,
        'customer_employee',
        response
      )

      if (failResult.blocked) {
        await this.userLogins.record({
          userId: attemptedUser?.id ?? null,
          status: 'blocked',
          failureReason: 'LOGIN_ATTEMPT_TIMEOUT',
          ctx,
        })
        return
      }

      await this.userLogins.record({
        userId: attemptedUser?.id ?? null,
        status: 'failed',
        failureReason: 'INVALID_CREDENTIALS',
        ctx,
      })

      const responseBody: Record<string, any> = {
        message: 'Incorrect Email or Password',
        error: parsedError.message,
        code: parsedError.code,
        debug: 'Incorrect email or password.',
      }
      if (failResult.remaining < 3) {
        responseBody.remainingAttempts = failResult.remaining
      }

      return response.badRequest(responseBody)
    }
  }

  async rootLogin(ctx: HttpContext) {
    const { logger, request, response, auth, session } = ctx
    logger.info('logging in root administrator', { email: request.input('email') })
    const validateRequest = LoginRequestSchema.safeParse(request.body())

    if (!validateRequest.success) {
      logger.warn('Invalid login request', validateRequest.error.message)
      return response.badRequest({
        message: 'Invalid login request',
        errors: validateRequest.error.issues,
      })
    }

    const isBlocked = await checkLoginThrottle(validateRequest.data.email, 'root', response)
    if (isBlocked) {
      const attemptedUser = await User.findBy('email', validateRequest.data.email)
      await this.userLogins.record({
        userId: attemptedUser?.id ?? null,
        status: 'blocked',
        failureReason: 'LOGIN_ATTEMPT_TIMEOUT',
        ctx,
      })
      return
    }

    try {
      const user = await User.verifyCredentials(
        validateRequest.data.email,
        validateRequest.data.password
      )

      await resetLoginThrottle(validateRequest.data.email, 'root')

      if (user.userType !== UserType.ROOT) {
        logger.warn('Invalid root login', { email: validateRequest.data.email })
        await this.userLogins.record({
          userId: user.id,
          status: 'blocked',
          failureReason: 'INVALID_USER_TYPE',
          ctx,
        })
        return response.badRequest({
          message: 'Incorrect Email or Password',
          error: 'User is not a root administrator',
        })
      }

      if (user.isTwoFactorEnabled) {
        session.regenerate()
        session.put('two_factor_user_id', user.id)
        await this.userLogins.record({
          userId: user.id,
          status: 'mfa_challenged',
          ctx,
        })
        return response.ok({ requiresTwoFactor: true })
      }

      session.forget('two_factor_user_id')
      await auth.use('web').login(user, validateRequest.data.rememberMe)
      await user.load('roles', (role) => {
        role.preload('permissions')
      })

      user.lastLoginAt = DateTime.now()
      await user.save()

      await this.userLogins.record({
        userId: user.id,
        status: 'success',
        ctx,
      })

      logger.info(`User ${user.normalizedUsername} logged in`)
      return response.ok({ message: 'User logged in successfully', user })
    } catch (error) {
      const parsedError = parseError(error)
      logger.error('Login failed with error:', {
        message: parsedError.message,
        code: parsedError.code,
      })

      const attemptedUser = await User.findBy('email', validateRequest.data.email)
      const failResult = await recordLoginFailure(validateRequest.data.email, 'root', response)

      if (failResult.blocked) {
        await this.userLogins.record({
          userId: attemptedUser?.id ?? null,
          status: 'blocked',
          failureReason: 'LOGIN_ATTEMPT_TIMEOUT',
          ctx,
        })
        return
      }

      await this.userLogins.record({
        userId: attemptedUser?.id ?? null,
        status: 'failed',
        failureReason: 'INVALID_CREDENTIALS',
        ctx,
      })

      const responseBody: Record<string, any> = {
        message: 'Incorrect Email or Password',
        error: parsedError.message,
        code: parsedError.code,
      }
      if (failResult.remaining < 3) {
        responseBody.remainingAttempts = failResult.remaining
      }

      return response.badRequest(responseBody)
    }
  }

  async employeeLogin(ctx: HttpContext) {
    const { logger, request, response, auth, session } = ctx
    logger.info('logging in employee', { email: request.input('email') })
    const validateRequest = LoginRequestSchema.safeParse(request.body())

    if (!validateRequest.success) {
      logger.warn('Invalid login request', validateRequest.error.message)
      return response.badRequest({
        message: 'Invalid login request',
        errors: validateRequest.error.issues,
      })
    }

    const isBlocked = await checkLoginThrottle(
      validateRequest.data.email,
      'customer_employee',
      response
    )
    if (isBlocked) {
      const attemptedUser = await User.findBy('email', validateRequest.data.email)
      await this.userLogins.record({
        userId: attemptedUser?.id ?? null,
        status: 'blocked',
        failureReason: 'LOGIN_ATTEMPT_TIMEOUT',
        ctx,
      })
      return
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

      await resetLoginThrottle(validateRequest.data.email, 'customer_employee')

      logger.info('User authenticated', { email: user.email, userType: user.userType })

      if (
        user.userType !== UserType.EMPLOYEE &&
        user.userType !== UserType.ROOT &&
        user.userType !== UserType.SYSTEM_ADMIN
      ) {
        logger.warn('Invalid employee login type', { email: user.email, actualType: user.userType })
        await this.userLogins.record({
          userId: user.id,
          status: 'blocked',
          failureReason: 'INVALID_USER_TYPE',
          ctx,
        })
        return response.badRequest({
          message: `This user is a ${user.userType}. Only employees can log in here.`,
        })
      }

      // Block deactivated employees
      if (!user.isActive) {
        logger.warn('Employee login blocked — account deactivated', { email: user.email })
        await this.userLogins.record({
          userId: user.id,
          status: 'blocked',
          failureReason: 'ACCOUNT_DEACTIVATED',
          ctx,
        })
        return response.forbidden({
          message: 'Account is deactivated. Please contact your administrator.',
        })
      }

      // Block unverified employees — ROOT and SYSTEM_ADMIN are exempt
      if (user.userType === UserType.EMPLOYEE && !user.isEmailVerified) {
        logger.warn('Employee login blocked — email not verified', { email: user.email })
        await this.userLogins.record({
          userId: user.id,
          status: 'blocked',
          failureReason: 'EMAIL_NOT_VERIFIED',
          ctx,
        })
        try {
          const portalUrl = env.get('PORTAL_URL') || 'http://localhost:4201'
          await this.users.sendVerificationEmail(user, portalUrl)
        } catch (e) {
          logger.error('Failed to send verification email', e)
        }
        return response.ok({ requiresEmailVerification: true })
      }

      if (user.isTwoFactorEnabled) {
        session.regenerate()
        session.put('two_factor_user_id', user.id)
        await this.userLogins.record({
          userId: user.id,
          status: 'mfa_challenged',
          ctx,
        })
        return response.ok({ requiresTwoFactor: true })
      }

      session.forget('two_factor_user_id')
      await auth.use('web').login(user, validateRequest.data.rememberMe)
      await user.load('roles', (role) => {
        role.preload('permissions')
      })
      await user.load('warehouses')

      user.lastLoginAt = DateTime.now()
      await user.save()

      await this.userLogins.record({
        userId: user.id,
        status: 'success',
        ctx,
      })

      logger.info(`User ${user.normalizedUsername} logged in`)
      const accessContext = await AuthService.getAccessContext(user.id, user.userType)
      return response.ok({ message: 'User logged in successfully', user, accessContext })
    } catch (error) {
      const parsedError = parseError(error)
      logger.error('Login failed with error:', {
        message: parsedError.message,
        code: parsedError.code,
      })

      const attemptedUser = await User.findBy('email', validateRequest.data.email)
      const failResult = await recordLoginFailure(
        validateRequest.data.email,
        'customer_employee',
        response
      )

      if (failResult.blocked) {
        await this.userLogins.record({
          userId: attemptedUser?.id ?? null,
          status: 'blocked',
          failureReason: 'LOGIN_ATTEMPT_TIMEOUT',
          ctx,
        })
        return
      }

      await this.userLogins.record({
        userId: attemptedUser?.id ?? null,
        status: 'failed',
        failureReason: 'INVALID_CREDENTIALS',
        ctx,
      })

      const responseBody: Record<string, any> = {
        message: 'Incorrect Email or Password',
        error: parsedError.message,
        code: parsedError.code,
        debug:
          'Confirm your email and password. Use testadmin@pentacore.com / password for verification.',
      }
      if (failResult.remaining < 3) {
        responseBody.remainingAttempts = failResult.remaining
      }

      return response.badRequest(responseBody)
    }
  }

  async redirect({ logger, ally, params, response }: HttpContext) {
    logger.info('logging in redirect to the user', { provider: params.provider })
    const validateParams = z.enum(PROVIDER).safeParse(params.provider)

    if (!validateParams.success) {
      logger.error('Invalid provider', validateParams.error.message)
      return response.badRequest({
        message: 'Invalid provider',
        errors: validateParams.error.issues,
      })
    }

    return ally.use(validateParams.data).redirect()
  }

  async callback({ logger, request, ally, auth, params, response }: HttpContext) {
    logger.info('logging in redirect to the user', { provider: params.provider })
    const validateParams = z.enum(PROVIDER).safeParse(params.provider)

    if (!validateParams.success) {
      logger.error('Invalid provider', validateParams.error.message)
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
        emailVerifiedAt: providerUser.emailVerificationState === 'verified' ? DateTime.now() : null,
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
        isEmailVerified: true,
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

    user.lastLoginAt = DateTime.now()
    await user.save()

    await this.userLogins.record({
      userId: user.id,
      status: 'success',
      ctx: { logger, ally, auth, params, response, request } as any,
    })

    logger.info(`Providing callback for ${providerUser.name}`)
    return response.redirect(env.get('FRONTEND_URL') + '/')
  }

  async me({ logger, auth }: HttpContext) {
    const user = auth.use('web').getUserOrFail()
    await user.load('customerProfile', (profile) => {
      profile.select(
        'id',
        'xenditCustomerId',
        'companyName',
        'defaultDeliveryMethod',
        'defaultPaymentMethod',
        'defaultShippingAddressId',
        'defaultBillingAddressId',
        'walletBalance',
        'discount'
      )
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
      logger.error('Invalid change password request', validateRequest.error.message)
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
      logger.warn('Invalid email format for password reset', validateEmail.error.message)
      return response.badRequest({
        message: 'Invalid email format for password reset',
        errors: validateEmail.error.issues,
      })
    }

    await this.users.sendResetPasswordEmail(validateEmail.data, env.get('FRONTEND_URL'))
    logger.info('Successfully sent change password email to user', validateEmail.data)
    return response.noContent()
  }

  async resetPassword({ request, response }: HttpContext) {
    const { token, password } = request.only(['token', 'password'])

    const user = await User.findByOrFail('passwordResetToken', token)

    if (!user.passwordResetTokenExpiresAt || user.passwordResetTokenExpiresAt < DateTime.now()) {
      return response.badRequest({ message: 'Token has expired' })
    }

    if (user.userType !== UserType.CUSTOMER) {
      return response.forbidden({
        message: 'Only customer accounts can reset password through this endpoint.',
      })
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

    if (!user || user.userType !== UserType.CUSTOMER) {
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
      logger.warn('Invalid user ID format for restore', validateId.error.message)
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

  async verifyEmail({ request, response }: HttpContext) {
    const token = (request.qs().token as string) || request.input('token')

    if (!token) {
      return response.badRequest({ message: 'Token is required' })
    }

    try {
      await this.users.verifyEmail(token)
      return response.ok({ message: 'Email verified successfully.' })
    } catch (error) {
      const parsedError = parseError(error)
      if (parsedError.code === '410' || parsedError.message.includes('expired')) {
        return response.gone({
          message: 'Verification token has expired. Please request a new one.',
        })
      }
      return response.badRequest({ message: parsedError.message })
    }
  }

  async sendVerificationEmail({ logger, auth, response }: HttpContext) {
    const user = auth.use('web').getUserOrFail()

    if (user.isEmailVerified) {
      return response.badRequest({ message: 'Email is already verified.' })
    }

    const isEmployee =
      user.userType === UserType.EMPLOYEE ||
      user.userType === UserType.SYSTEM_ADMIN ||
      user.userType === UserType.ROOT
    const baseUrl = isEmployee
      ? env.get('PORTAL_URL') || 'http://localhost:4201'
      : env.get('FRONTEND_URL') || 'http://localhost:4200'

    logger.info('Sending verification email for authenticated user', {
      email: user.email,
      isEmployee,
      baseUrl,
    })
    await this.users.sendVerificationEmail(user, baseUrl)
    return response.noContent()
  }

  async resendVerificationEmail({ logger, request, response }: HttpContext) {
    const email = request.input('email') as string

    if (!email) {
      return response.badRequest({ message: 'Email is required' })
    }

    const user = await User.findBy('email', email)

    // Silently succeed if user not found — prevents email enumeration
    if (!user || user.isEmailVerified) {
      logger.info('Resend verification: user not found or already verified', { email })
      return response.noContent()
    }

    if (user.userType === UserType.CUSTOMER) {
      return response.badRequest({ message: 'Customers must log in to resend verification.' })
    }

    logger.info('Resending verification email for employee', { email })
    try {
      const portalUrl = env.get('PORTAL_URL') || 'http://localhost:4201'
      await this.users.sendVerificationEmail(user, portalUrl)
    } catch (e) {
      logger.error('Failed to resend verification email', e)
    }
    return response.noContent()
  }

  async twoFactorChallenge(ctx: HttpContext) {
    const { logger, request, response, auth, session } = ctx
    const userId = session.get('two_factor_user_id')
    if (!userId)
      return response.unauthorized({ message: 'No pending two-factor authentication session.' })

    const isBlocked = await checkTwoFaThrottle(userId, response)
    if (isBlocked) {
      await this.userLogins.record({
        userId,
        status: 'blocked',
        failureReason: 'LOGIN_ATTEMPT_TIMEOUT',
        ctx,
      })
      return
    }

    const validateRequest = twoFactorChallengeSchema.safeParse(request.body())

    if (!validateRequest.success) {
      logger.warn('Invalid 2FA challenge request', validateRequest.error.message)
      return response.badRequest(validateRequest.error.message)
    }

    const { code, recoveryCode } = validateRequest.data
    const user = await User.findOrFail(userId)

    let isValid = false

    if (recoveryCode) {
      isValid = await this.twoFactor.verifyRecoveryCode(user, recoveryCode)
    } else if (code) {
      isValid = await this.twoFactor.verify(user, code)
    }

    if (!isValid) {
      const failResult = await recordTwoFaFailure(userId, response)
      if (failResult.blocked) {
        await this.userLogins.record({
          userId,
          status: 'blocked',
          failureReason: 'LOGIN_ATTEMPT_TIMEOUT',
          ctx,
        })
        return
      }

      await this.userLogins.record({
        userId: user.id,
        status: 'failed',
        failureReason: 'INVALID_2FA_CODE',
        ctx,
      })

      const responseBody: Record<string, any> = { message: 'Invalid code. Please try again.' }
      if (failResult.remaining < 3) {
        responseBody.remainingAttempts = failResult.remaining
      }
      return response.badRequest(responseBody)
    }

    await resetTwoFaThrottle(userId)
    session.forget('two_factor_user_id')
    await auth.use('web').login(user)

    // Load relations and build the same response shape as the standard login endpoints
    if (user.userType === UserType.CUSTOMER) {
      await user.load('customerProfile', (profile) => {
        profile.preload('shippingAddress')
        profile.preload('billingAddress')
      })
    }

    await user.load('roles', (role) => {
      role.preload('permissions')
    })
    await user.load('warehouses')

    user.lastLoginAt = DateTime.now()
    await user.save()

    await this.userLogins.record({
      userId: user.id,
      status: 'success',
      ctx,
    })

    logger.info(`User ${user.normalizedUsername} completed 2FA and logged in`)
    const accessContext = await AuthService.getAccessContext(user.id, user.userType)
    return response.ok({ message: 'User logged in successfully', user, accessContext })
  }

  async twoFactorSetup({ auth, session, response }: HttpContext) {
    const user = auth.use('web').getUserOrFail()
    const { secret, qrCodeDataUrl } = await this.twoFactor.generateSetupData(user)

    // Hold the unconfirmed secret in session until they confirm
    session.put('two_factor_pending_secret', secret)

    return response.ok({ qrCodeDataUrl })
  }

  async twoFactorConfirm({ logger, auth, request, session, response }: HttpContext) {
    const user = auth.use('web').getUserOrFail()
    const validateRequest = twoFactorCodeSchema.safeParse(request.body())

    if (!validateRequest.success) {
      logger.warn('Invalid ', validateRequest.error.message)
      return response.badRequest(validateRequest.error.message)
    }

    const { code } = validateRequest.data

    const secret = session.get('two_factor_pending_secret')
    if (!secret) return response.badRequest({ message: 'No pending 2FA setup found.' })

    try {
      const recoveryCodes = await this.twoFactor.confirmSetup(user, secret, code)
      session.forget('two_factor_pending_secret')

      return response.ok({ recoveryCodes })
    } catch {
      return response.badRequest({ message: 'Invalid code. Please scan the QR code again.' })
    }
  }

  async twoFactorDisable({ logger, auth, request, response }: HttpContext) {
    const user = auth.use('web').getUserOrFail()
    const validateRequest = twoFactorCodeSchema.safeParse(request.body())

    if (!validateRequest.success) {
      logger.warn('Invalid ', validateRequest.error.message)
      return response.badRequest(validateRequest.error.message)
    }

    const { code } = validateRequest.data

    if (!(await this.twoFactor.verify(user, code))) {
      return response.badRequest({ message: 'Invalid code.' })
    }

    await this.twoFactor.disable(user)
    return response.ok({ message: '2FA has been disabled.' })
  }

  async adminRemoveTwoFactor({ logger, auth, params, request, response }: HttpContext) {
    const actor = auth.use('web').getUserOrFail()

    // 1. Validate target ID
    const validateId = z.uuid().safeParse(params.id)
    if (!validateId.success) {
      return response.badRequest({ message: 'Invalid user ID.' })
    }

    // 2. Validate body (optional reason)
    const validateBody = adminRemoveTwoFactorSchema.safeParse(request.body())
    if (!validateBody.success) {
      return response.badRequest(validateBody.error.message)
    }

    // 3. Find target user
    const target = await User.find(validateId.data)
    if (!target) {
      return response.notFound({ message: 'User not found.' })
    }

    // 4. Block self-removal
    if (actor.id === target.id) {
      return response.badRequest({
        message: 'Use the self-service endpoint to manage your own 2FA.',
      })
    }

    // 5. Check 2FA is actually enabled
    if (!target.isTwoFactorEnabled) {
      return response.badRequest({ message: 'This user does not have 2FA enabled.' })
    }

    // 6. Enforce hierarchy — Root users are protected unconditionally
    if (target.userType === UserType.ROOT) {
      return response.forbidden({ message: 'Cannot remove 2FA for a Root administrator.' })
    }

    // 7. Protect System Admins — only Root can touch them
    if (target.userType === UserType.SYSTEM_ADMIN) {
      if (actor.userType !== UserType.ROOT) {
        return response.forbidden({
          message: 'Only Root administrators can remove 2FA for a System Administrator.',
        })
      }
    }
    // 8. Employee targets — require EMPLOYEE_MANAGE + rank superiority
    else if (target.userType === UserType.EMPLOYEE) {
      if (actor.userType !== UserType.ROOT && actor.userType !== UserType.SYSTEM_ADMIN) {
        // Check permission via access context
        const actorCtx = await AuthService.getAccessContext(actor.id, actor.userType)
        if (!actorCtx.permissions.includes(PermissionAction.EMPLOYEE_MANAGE)) {
          return response.forbidden({ message: 'You do not have permission to manage employees.' })
        }

        // Rank check: actor must outrank target
        const actorRank = await actor.getMaxRoleRank()
        const targetRank = await target.getMaxRoleRank()
        if (actorRank <= targetRank) {
          return response.forbidden({
            message: 'You cannot remove 2FA for a user with an equal or higher role.',
          })
        }
      }
    }
    // 9. Customer / Guest targets — require CUSTOMER_MANAGE
    else if (target.userType === UserType.CUSTOMER || target.userType === UserType.GUEST_CUSTOMER) {
      if (actor.userType !== UserType.ROOT && actor.userType !== UserType.SYSTEM_ADMIN) {
        const actorCtx = await AuthService.getAccessContext(actor.id, actor.userType)
        if (!actorCtx.permissions.includes(PermissionAction.CUSTOMER_MANAGE)) {
          return response.forbidden({ message: 'You do not have permission to manage customers.' })
        }
      }
    } else {
      // Unknown user type
      return response.forbidden({ message: 'Cannot remove 2FA for this user type.' })
    }

    // 10. Disable 2FA
    await this.twoFactor.disable(target)

    // 11. Clear access context cache (employees only; customers have no cached context)
    if (target.userType === UserType.EMPLOYEE) {
      await AuthService.clearAccessContext(target.id)
    }

    // 12. Audit log
    await this.audit.log(actor, {
      event: 'auth.two_factor_removed',
      auditableType: 'User',
      auditableId: target.id,
      oldValues: { twoFactorEnabled: true },
      newValues: { twoFactorEnabled: false, reason: validateBody.data.reason ?? null },
      ctx: { request } as HttpContext,
    })

    logger.info(`Admin ${actor.email} removed 2FA for ${target.email}`)
    return response.ok({ message: `2FA has been removed for ${target.normalizedUsername}.` })
  }
}
