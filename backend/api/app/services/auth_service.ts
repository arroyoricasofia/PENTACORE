import { type ChangePasswordRequest, type RegisterRequest } from '@pentacore/validators'
import User from '#models/user'
import CustomerProfile from '#models/customer_profile'
import {
  UserType,
  PermissionAction,
  type AccessContext,
  type TemporaryRoleAssignment,
} from '@pentacore/models'
import { DateTime } from 'luxon'
import logger from '@adonisjs/core/services/logger'
import hash from '@adonisjs/core/services/hash'
import { Exception } from '@adonisjs/core/exceptions'
import { EmailQueueService } from '#services/email_queue_service'
import env from '#start/env'
import string from '@adonisjs/core/helpers/string'
import { PaymentsService } from '#services/payments_service'
import { inject } from '@adonisjs/core'
import cache from '@adonisjs/cache/services/main'
import AuditService from '#services/audit_service'
import type { HttpContext } from '@adonisjs/core/http'
import db from '@adonisjs/lucid/services/db'
import UserRole from '#models/user_role'
import { normalize } from '@pentacore/utils'

@inject()
export class AuthService {
  private emailQueue = new EmailQueueService()

  constructor(
    protected payments: PaymentsService,
    protected audit: AuditService
  ) {}

  async ensureCustomerProfileWithXendit(user: User) {
    const profile = await CustomerProfile.firstOrCreate(
      { userId: user.id },
      {
        userId: user.id,
      }
    )

    if (profile.xenditCustomerId) {
      return profile
    }

    logger.info('Customer profile missing Xendit ID; creating customer in Xendit', {
      userId: user.id,
      email: user.email,
    })

    const xenditCustomer = await this.payments.createCustomer(user)
    profile.xenditCustomerId = xenditCustomer.id
    await profile.save()

    return profile
  }

  static async getAccessContext(userId: string, userType: UserType): Promise<AccessContext> {
    if (userType === UserType.CUSTOMER || userType === UserType.GUEST_CUSTOMER) {
      return { roles: [], highestRank: 0, permissions: [], warehouseIds: [] }
    }

    if (userType === UserType.ROOT || userType === UserType.SYSTEM_ADMIN) {
      const allPermissions = Object.values(PermissionAction)
      return {
        roles: [userType === UserType.ROOT ? 'Root' : 'System Admin'],
        highestRank: 1000,
        permissions: allPermissions,
        warehouseIds: [],
        warehouses: [],
        temporaryRoles: [],
        nextAccessChangeAt: null,
      }
    }

    const now = DateTime.utc()
    const activeAssignments = await UserRole.query()
      .where('userId', userId)
      .whereNull('revokedAt')
      .where('startsAt', '<=', now.toSQL()!)
      .where((q) => q.whereNull('expiresAt').orWhere('expiresAt', '>', now.toSQL()!))
      .preload('role', (roleQuery) => roleQuery.preload('permissions'))
      .preload('assigner', (assignerQuery) => assignerQuery.select('id', 'firstName', 'lastName'))
      .orderBy('createdAt', 'asc')

    const permissionSet = new Set<string>()
    const roles: string[] = []
    let highestRank = 0
    const allPermissionActions = Object.values(PermissionAction)

    for (const assignment of activeAssignments) {
      if (!roles.includes(assignment.role.roleName)) {
        roles.push(assignment.role.roleName)
      }
      highestRank = Math.max(highestRank, assignment.role.rank)

      for (const permission of assignment.role.permissions) {
        if (permission.name === '*') {
          // Global wildcard — grant every known permission.
          for (const action of allPermissionActions) {
            permissionSet.add(action)
          }
        } else if (permission.name.endsWith(':*')) {
          // Resource-level wildcard, e.g. "releasing:*" — grant every action on that resource.
          const prefix = permission.name.slice(0, -1) // "releasing:*" -> "releasing:"
          for (const action of allPermissionActions) {
            if (action.startsWith(prefix)) {
              permissionSet.add(action)
            }
          }
        } else {
          permissionSet.add(permission.name)
        }
      }
    }

    const temporaryAssignments = activeAssignments.filter((a) => a.expiresAt !== null)

    const user = await User.query()
      .where('id', userId)
      .select('id', 'warehouse_scope')
      .firstOrFail()

    let warehouseRows: Array<{
      id: string
      name: string
      is_default?: boolean
      expires_at?: Date | string | null
    }>
    if (user.warehouseScope === 'all') {
      warehouseRows = await db
        .from('warehouses')
        .where('is_active', true)
        .whereNull('deleted_at')
        .select('id', 'name', 'is_default')
    } else {
      warehouseRows = await db
        .from('warehouse_scopes as scope')
        .join('warehouses as warehouse', 'warehouse.id', 'scope.warehouse_id')
        .where('scope.user_id', userId)
        .whereNull('scope.revoked_at')
        .where('warehouse.is_active', true)
        .whereNull('warehouse.deleted_at')
        .where((query) => {
          query.whereNull('scope.expires_at').orWhere('scope.expires_at', '>', now.toSQL()!)
        })
        .select('warehouse.id', 'warehouse.name', 'warehouse.is_default', 'scope.expires_at')
    }

    const accessBoundaries = [
      ...temporaryAssignments.map((assignment) => assignment.expiresAt!),
      ...warehouseRows
        .filter((warehouse) => warehouse.expires_at)
        .map((warehouse) => DateTime.fromJSDate(new Date(warehouse.expires_at!)).toUTC()),
    ].sort((left, right) => left.toMillis() - right.toMillis())

    return {
      roles,
      highestRank,
      permissions: [...permissionSet],
      warehouseIds: warehouseRows.map((warehouse) => warehouse.id),
      warehouses: warehouseRows.map((warehouse) => ({
        id: warehouse.id,
        name: warehouse.name,
        isDefault: warehouse.is_default ?? false,
      })),
      temporaryRoles: temporaryAssignments.map(
        (assignment) => assignment.serialize() as unknown as TemporaryRoleAssignment
      ),
      nextAccessChangeAt: accessBoundaries[0]?.toUTC().toISO() ?? null,
    }
  }

  static async clearAccessContext(userId: string): Promise<void> {
    await cache.delete({ key: `user:${userId}:access` })
    logger.info('AccessContext cache cleared', { userId })
  }

  async registerCustomer(request: RegisterRequest, actor?: User, ctx?: HttpContext) {
    const existingUser = await User.findBy('email', request.email)

    if (existingUser) {
      if (existingUser.userType !== UserType.GUEST_CUSTOMER) {
        logger.error('User already exists', existingUser)
        throw new Exception('Email is already in use.', { status: 409 })
      }

      logger.info('Promoting guest customer to registered customer', {
        userId: existingUser.id,
        email: request.email,
      })

      existingUser.firstName = request.firstName
      existingUser.lastName = request.lastName
      existingUser.normalizedUsername = normalize(request.firstName, request.lastName)
      existingUser.password = request.password
      existingUser.userType = UserType.CUSTOMER
      existingUser.lastLoginAt = DateTime.now()
      existingUser.isActive = true
      existingUser.deletedAt = null

      await existingUser.save()

      await this.ensureCustomerProfileWithXendit(existingUser)

      logger.info('Guest customer successfully claimed and upgraded to customer', {
        userId: existingUser.id,
      })

      if (actor || ctx) {
        await this.audit.log(actor ?? existingUser, {
          event: 'auth.guest_customer_claimed',
          auditableType: 'User',
          auditableId: existingUser.id,
          newValues: existingUser.toJSON(),
          ctx,
        })
      }

      return existingUser
    }

    const registerUser = await User.create({
      firstName: request.firstName,
      lastName: request.lastName,
      email: request.email,
      password: request.password,
      userType: UserType.CUSTOMER,
      lastLoginAt: DateTime.now(),
    })

    await registerUser.save()

    await this.ensureCustomerProfileWithXendit(registerUser)

    logger.info('user successfully created')

    if (actor) {
      await this.audit.log(actor, {
        event: 'auth.customer_registered',
        auditableType: 'User',
        auditableId: registerUser.id,
        newValues: registerUser.toJSON(),
        ctx,
      })
    }

    return registerUser
  }

  async changePassword(
    email: string,
    request: ChangePasswordRequest,
    actor?: User,
    ctx?: HttpContext
  ) {
    logger.info('Change password request', request)
    const user = await User.findBy('email', email)

    if (!user) {
      logger.error('Invalid credentials')
      throw new Exception('Invalid credentials', { status: 400 })
    }
    const oldValues = user.toJSON()

    if (!user.password) {
      logger.error(`User ${user.id} is logged in with OAuth`)
      throw new Exception('User is logged in with OAuth', { status: 400 })
    }

    const isPasswordValid = await hash.verify(user.password, request.password)

    if (!isPasswordValid) {
      logger.error('Current password is incorrect', { email: user.email })
      throw new Exception('Current password is incorrect', { status: 400 })
    }

    user.password = request.newPassword
    await user.save()

    if (actor) {
      await this.audit.log(actor, {
        event: 'auth.password_changed',
        auditableType: 'User',
        auditableId: user.id,
        oldValues,
        newValues: user.toJSON(),
        ctx,
      })
    }

    return true
  }

  async restore(userId: string, actor?: User, ctx?: HttpContext) {
    logger.info('Restoring user', userId)

    const user = await User.findOrFail(userId)

    if (user.deletedAt === null) {
      logger.error(`User ${userId} is not deleted`)
      throw new Exception('User is not deleted', { status: 400 })
    }
    const oldValues = user.toJSON()

    user.deletedAt = null
    await user.save()

    logger.info('Successfully restored user', userId)

    if (actor) {
      await this.audit.log(actor, {
        event: 'auth.user_restored',
        auditableType: 'User',
        auditableId: user.id,
        oldValues,
        newValues: user.toJSON(),
        ctx,
      })
    }
  }

  async sendResetPasswordEmail(email: string, frontendUrl?: string) {
    const user = await User.findBy('email', email)

    if (!user || user.userType !== UserType.CUSTOMER) {
      logger.info('Password reset requested for non-customer or non-existent email', { email })
      return // Silently succeed to prevent email enumeration
    }

    const token = string.generateRandom(64)
    const expiresAt = DateTime.now().plus({ hours: 1 })

    user.passwordResetToken = token
    user.passwordResetTokenExpiresAt = expiresAt
    await user.save()

    const base = (frontendUrl || env.get('FRONTEND_URL')).replace(/\/+$/, '')
    const resetUrl = `${base}/auth/reset-password?token=${token}`

    await this.emailQueue.enqueue({
      type: 'password_reset',
      recipient: email,
      payload: { resetUrl, firstName: user.firstName },
      priority: 1, // highest — user is blocked waiting on this
      idempotencyKey: `password_reset:${token}`,
    })
  }

  async sendVerificationEmail(user: User, frontendUrl?: string) {
    // Reuse an existing, still-valid token to prevent spam
    const hasValidToken =
      user.emailVerificationToken !== null &&
      user.emailVerificationTokenExpiresAt !== null &&
      user.emailVerificationTokenExpiresAt > DateTime.now()

    if (!hasValidToken) {
      const token = string.generateRandom(64)
      user.emailVerificationToken = token
      user.emailVerificationTokenExpiresAt = DateTime.now().plus({ hours: 24 })
      await user.save()
    }

    const isEmployee =
      user.userType === UserType.EMPLOYEE ||
      user.userType === UserType.SYSTEM_ADMIN ||
      user.userType === UserType.ROOT

    let targetBaseUrl = frontendUrl
    if (!targetBaseUrl) {
      if (isEmployee) {
        targetBaseUrl = env.get('PORTAL_URL') || 'http://localhost:4201'
      } else {
        targetBaseUrl = env.get('FRONTEND_URL') || 'http://localhost:4200'
      }
    }

    const base = targetBaseUrl.replace(/\/+$/, '')
    const verifyUrl = `${base}/auth/verify-email?token=${user.emailVerificationToken}`

    await this.emailQueue.enqueue({
      type: 'email_verification',
      recipient: user.email,
      payload: { verifyUrl, firstName: user.firstName, isEmployee },
      priority: 2,
      idempotencyKey: `email_verification:${user.emailVerificationToken}`,
    })

    logger.info('Verification email queued', { email: user.email, isEmployee, verifyUrl })
  }

  async verifyEmail(token: string) {
    const user = await User.findBy('emailVerificationToken', token)

    if (!user) {
      throw new Exception('Invalid or expired verification token', { status: 400 })
    }

    if (
      !user.emailVerificationTokenExpiresAt ||
      user.emailVerificationTokenExpiresAt < DateTime.now()
    ) {
      throw new Exception('Verification token has expired', { status: 410 })
    }

    user.isEmailVerified = true
    user.emailVerifiedAt = DateTime.now()
    user.emailVerificationToken = null
    user.emailVerificationTokenExpiresAt = null
    await user.save()

    logger.info('Email verified successfully', { userId: user.id })
    return user
  }
}
