import User from '#models/user'
import type { HttpContext } from '@adonisjs/core/http'
import { DateTime } from 'luxon'
import { UserType } from '@pentacore/models'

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

  async logout({ response, auth }: HttpContext) {
    await auth.use('web').logout()

    response.ok({ message: 'User logged out successfully' })
  }
}
