import type User from '#models/user'
import AppBasePolicy from '#policies/app_base_policy'
import { type AuthorizerResponse } from '@adonisjs/bouncer/types'
import { UserType } from '@pentacore/models'

/**
 * CustomerPolicy
 *
 * Base policy for all customer-facing API endpoints (Store application).
 * Inherits the AppBasePolicy `before` hook (ROOT bypass), then additionally
 * ensures that only users with `UserType.CUSTOMER` or `UserType.GUEST_CUSTOMER`
 * can proceed.
 *
 * Downstream customer policies (e.g., OrderPolicy, RefundPolicy) should extend
 * this class to inherit both ROOT bypass and customer type-checking.
 */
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
}
