import type User from '#models/user'
import AppBasePolicy from '#policies/app_base_policy'
import { type AuthorizerResponse } from '@adonisjs/bouncer/types'
import { UserType } from '@pentacore/models'

/**
 * RootPolicy
 *
 * Restricts access exclusively to ROOT administrators.
 * Inherits the AppBasePolicy `before` hook which already grants ROOT users
 * full access. The additional `before` check here ensures that non-ROOT
 * users are explicitly denied when this policy is applied to a route.
 */
export default class RootPolicy extends AppBasePolicy {
  async before(user: User | null): Promise<AuthorizerResponse> {
    const baseResult = await super.before(user)
    if (typeof baseResult === 'boolean') {
      return baseResult
    }

    if (user?.userType !== UserType.ROOT) {
      return false
    }

    return undefined as unknown as AuthorizerResponse
  }
}

// Retaining RootPolicy as it is specific to ROOT administrators and does not overlap with UnifiedPolicy.
