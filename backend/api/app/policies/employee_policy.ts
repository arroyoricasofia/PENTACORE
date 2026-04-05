import type User from '#models/user'
import AppBasePolicy from '#policies/app_base_policy'
import { type AuthorizerResponse } from '@adonisjs/bouncer/types'
import { UserType } from '@pentacore/models'

/**
 * EmployeePolicy
 *
 * Base policy for all employee-facing API endpoints.
 * Inherits the AppBasePolicy `before` hook (ROOT bypass), then additionally
 * ensures that only users with `UserType.EMPLOYEE` can proceed.
 *
 * Downstream employee policies (e.g., InventoryPolicy, ReceivingPolicy)
 * should extend this class to inherit both ROOT bypass and employee
 * type-checking without duplication.
 */
export default class EmployeePolicy extends AppBasePolicy {
  async before(user: User | null): Promise<AuthorizerResponse> {
    const baseResult = await super.before(user)
    if (typeof baseResult === 'boolean') {
      return baseResult
    }

    if (user?.userType !== UserType.EMPLOYEE) {
      return false
    }

    return undefined as unknown as AuthorizerResponse
  }
}
