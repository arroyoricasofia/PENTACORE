import type User from '#models/user'
import { BasePolicy } from '@adonisjs/bouncer'
import { type AuthorizerResponse } from '@adonisjs/bouncer/types'
import { UserType } from '@pentacore/models'

/**
 * AppBasePolicy
 *
 * The foundational policy for all Bouncer authorization policies.
 * The `before` hook automatically grants full access to ROOT administrators,
 * bypassing any downstream action-level checks.
 *
 * All domain policies (RootPolicy, EmployeePolicy, CustomerPolicy) should
 * extend this class instead of Bouncer's BasePolicy directly.
 */
export default class AppBasePolicy extends BasePolicy {
  async before(user: User | null): Promise<AuthorizerResponse> {
    if (user?.userType === UserType.ROOT) {
      return true
    }

    return undefined as unknown as AuthorizerResponse
  }
}
