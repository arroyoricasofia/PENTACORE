import User from '#models/user'
import type { HttpContext } from '@adonisjs/core/http'
import { UserType } from '@pentacore/models'
import { DateTime } from 'luxon'
import { normalizeUsername } from '@pentacore/utils/normalize-username.js'

export default class AuthController {
  async register({ request, response, auth }: HttpContext) {
    const data = request.only(['firstName', 'lastName', 'email', 'password'])

    const user = await User.findBy('email', data.email)
    if (user) {
      response.abort({ message: 'Email is already in use.' })
    }

    const registerUser = new User()
    await registerUser
      .fill({
        firstName: data.firstName,
        lastName: data.lastName,
        email: data.email,
        password: data.password,
        userType: UserType.CUSTOMER,
        normalizedUsername: normalizeUsername(data.firstName, data.lastName),
      })
      .save()

    await auth.use('web').login(registerUser)

    registerUser.lastLoginAt = DateTime.now()
    await registerUser.save()

    response.created({ message: 'User registered successfully', registerUser })
  }

  async login({ request, response, auth }: HttpContext) {
    const { email, password } = request.only(['email', 'password'])

    const user = await User.verifyCredentials(email, password)

    await auth.use('web').login(user)

    user.lastLoginAt = DateTime.now()
    await user.save()

    response.ok({ message: 'User logged in successfully', user })
  }

  async redirect({ ally, params }: HttpContext) {
    return ally.use(params.provider).redirect()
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
    await auth.use('web').logout()

    response.ok({ message: 'User logged out successfully' })
  }
}
