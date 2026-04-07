import type User from '#models/user'
import AppBasePolicy from '#policies/app_base_policy'
import { type AuthorizerResponse } from '@adonisjs/bouncer/types'
import { UserType } from '@pentacore/models'

export default class CustomerPolicy extends AppBasePolicy {
  async before(user: User | null): Promise<AuthorizerResponse> {
    const baseResult = await super.before(user)
    if (typeof baseResult === 'boolean') {
      return baseResult
    }

    if (user?.userType !== UserType.CUSTOMER && user?.userType !== UserType.GUEST_CUSTOMER) {
      return false
    }

    return undefined as unknown as AuthorizerResponse
  }

  async access() {
    return true
  }
}
