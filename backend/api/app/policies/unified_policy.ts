import type User from '#models/user'
import AppBasePolicy from '#policies/app_base_policy'
import { AuthService } from '#services/auth_service'
import { UserType, type PermissionAction } from '@pentacore/models'

/**
 * UnifiedPolicy
 *
 * The single authorisation policy for all domain controllers.
 *
 * Hierarchy (evaluated top → bottom):
 *   1. ROOT  → always passes (handled by AppBasePolicy.before)
 *   2. EMPLOYEE → must hold the requested PermissionAction (if supplied).
 *                  When no action is given the check passes on employee status alone.
 *   3. CUSTOMER / GUEST_CUSTOMER → may only reach their own resources.
 *                  A PermissionAction argument is ignored for customers.
 *   4. Everything else → denied.
 *
 * Usage inside controllers:
 *   // Employee-only gate (permission required)
 *   await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.EMPLOYEE_MANAGE)
 *
 *   // Employee-only gate (no specific permission, just needs to be staff)
 *   await bouncer.with(UnifiedPolicy).authorize('action')
 *
 *   // Shared gate – employees need the permission, customers must own the resource
 *   await bouncer.with(UnifiedPolicy).authorize('resource', resourceOwnerId, PermissionAction.ORDER_READ)
 *
 *   // Shared gate – no permission required for employees, customers still scoped
 *   await bouncer.with(UnifiedPolicy).authorize('resource', resourceOwnerId)
 *
 *   // Shared gate – customers pass, employees must hold the required permission
 *   await bouncer.with(UnifiedPolicy).authorize('customerOrAction', PermissionAction.CHAT_READ)
 *
 *   // Strict customer-only gate (excludes guest customers)
 *   await bouncer.with(UnifiedPolicy).authorize('customerOnly')
 *
 *   // Warehouse-scoped gate – checks both warehouse access AND an optional permission
 *   await bouncer.with(UnifiedPolicy).authorize('warehouseAction', warehouseId, PermissionAction.INVENTORY_READ)
 */
export default class UnifiedPolicy extends AppBasePolicy {
  /**
   * Gate: employee-level access (optionally requiring a specific permission).
   *
   * • Customers are **denied** — this gate is for staff-only endpoints.
   * • Employees pass if `requiredAction` is omitted or if they hold the permission.
   */
  async action(
    user: User,
    requiredAction?: PermissionAction | PermissionAction[]
  ): Promise<boolean> {
    if (user.userType === UserType.ROOT || user.userType === UserType.SYSTEM_ADMIN) {
      return true
    }

    if (user.userType === UserType.CUSTOMER || user.userType === UserType.GUEST_CUSTOMER) {
      return false
    }

    if (user.userType !== UserType.EMPLOYEE) {
      return false
    }

    if (!user.isActive) return false

    // No specific permission requested — employee status alone is sufficient.
    if (!requiredAction) {
      return true
    }

    const ctx = await AuthService.getAccessContext(user.id, user.userType)
    if (Array.isArray(requiredAction)) {
      return requiredAction.some((action) => ctx.permissions.includes(action))
    }
    return ctx.permissions.includes(requiredAction)
  }

  /**
   * Gate: customer-friendly access.
   *
   * • Customers / guest customers pass by default.
   * • Employees pass only when they hold the required permission.
   */
  async customerOrAction(
    user: User,
    requiredAction: PermissionAction | PermissionAction[]
  ): Promise<boolean> {
    if (user.userType === UserType.ROOT || user.userType === UserType.SYSTEM_ADMIN) {
      return true
    }

    if (user.userType === UserType.CUSTOMER) {
      return true
    }

    if (user.userType !== UserType.EMPLOYEE) {
      return false
    }

    if (!user.isActive) return false

    const ctx = await AuthService.getAccessContext(user.id, user.userType)
    if (Array.isArray(requiredAction)) {
      return requiredAction.some((action) => ctx.permissions.includes(action))
    }
    return ctx.permissions.includes(requiredAction)
  }

  /**
   * Gate: registered customer only.
   *
   * • Allows only `UserType.CUSTOMER`.
   * • Denies guests and non-customer staff accounts.
   */
  async customerOnly(user: User): Promise<boolean> {
    return (
      user.userType === UserType.CUSTOMER ||
      user.userType === UserType.ROOT ||
      user.userType === UserType.SYSTEM_ADMIN
    )
  }

  /**
   * Gate: resource-level access (employees + customers).
   *
   * • Customers / guests pass **only** when `user.id === resourceOwnerId`.
   * • Employees pass when `requiredAction` is omitted or they hold the permission.
   */
  async resource(
    user: User,
    resourceOwnerId: string,
    requiredAction?: PermissionAction
  ): Promise<boolean> {
    if (user.userType === UserType.ROOT || user.userType === UserType.SYSTEM_ADMIN) {
      return true
    }

    if (user.userType === UserType.CUSTOMER || user.userType === UserType.GUEST_CUSTOMER) {
      return user.id === resourceOwnerId
    }

    if (user.userType !== UserType.EMPLOYEE) {
      return false
    }

    if (!user.isActive) return false

    if (!requiredAction) {
      return true
    }

    const ctx = await AuthService.getAccessContext(user.id, user.userType)
    return ctx.permissions.includes(requiredAction)
  }

  async warehouseAction(
    user: User,
    warehouseId: string,
    requiredAction?: PermissionAction
  ): Promise<boolean> {
    if (user.userType === UserType.ROOT || user.userType === UserType.SYSTEM_ADMIN) {
      return true
    }

    if (user.userType === UserType.CUSTOMER || user.userType === UserType.GUEST_CUSTOMER) {
      return false
    }

    if (user.userType !== UserType.EMPLOYEE) {
      return false
    }

    if (!user.isActive) return false

    // ── Warehouse scope check ─────────────────────────────────────────────────
    // Import inline to avoid circular deps at module-load time.
    const { WarehouseScope } = await import('@pentacore/models')

    const ctx = await AuthService.getAccessContext(user.id, user.userType)

    if (user.warehouseScope !== WarehouseScope.ALL) {
      if (!ctx.warehouseIds.includes(warehouseId)) {
        return false
      }
    }

    // ── Permission check ──────────────────────────────────────────────────────
    if (!requiredAction) {
      return true
    }

    return ctx.permissions.includes(requiredAction)
  }

  /**
   * Gate: ROOT only access.
   */
  async rootOnly(user: User): Promise<boolean> {
    return user.userType === UserType.ROOT
  }

  /**
   * Gate: ROOT or SYSTEM_ADMIN only access.
   */
  async systemAdminOnly(user: User): Promise<boolean> {
    return user.userType === UserType.ROOT || user.userType === UserType.SYSTEM_ADMIN
  }
}
