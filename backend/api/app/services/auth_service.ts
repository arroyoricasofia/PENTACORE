import { type ChangePasswordRequest, type RegisterRequest } from '@pentacore/validators'
import User from '#models/user'
import CustomerProfile from '#models/customer_profile'
import { UserType, PermissionAction, type AccessContext } from '@pentacore/models'
import { DateTime } from 'luxon'
import logger from '@adonisjs/core/services/logger'
import hash from '@adonisjs/core/services/hash'
import { Exception } from '@adonisjs/core/exceptions'
import mail from '@adonisjs/mail/services/main'
import env from '#start/env'
import string from '@adonisjs/core/helpers/string'
import { PaymentsService } from '#services/payments_service'
import { inject } from '@adonisjs/core'
import cache from '@adonisjs/cache/services/main'
import AuditService from '#services/audit_service'
import type { HttpContext } from '@adonisjs/core/http'

@inject()
export class AuthService {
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
    // Customers / guests have no roles or permissions
    if (userType === UserType.CUSTOMER || userType === UserType.GUEST_CUSTOMER) {
      return { roles: [], highestRank: 0, permissions: [], warehouseIds: [] }
    }

    // ROOT bypasses everything; return a sentinel context with ALL permissions for UI toggling
    if (userType === UserType.ROOT) {
      return {
        roles: ['root'],
        highestRank: 1000,
        permissions: Object.values(PermissionAction),
        warehouseIds: [],
      }
    }

    return cache.getOrSet({
      key: `user:${userId}:access`,
      ttl: '1h',
      factory: async () => {
        logger.info('AccessContext cache miss — hydrating from DB', { userId })

        const user = await User.query()
          .where('id', userId)
          .preload('roles', (rolesQuery) => {
            rolesQuery.preload('permissions')
          })
          .preload('warehouses')
          .select('id')
          .firstOrFail()

        const roles: string[] = []
        let highestRank = 0
        const permissionSet = new Set<string>()

        for (const role of user.roles) {
          roles.push(role.roleName)
          if (role.rank > highestRank) {
            highestRank = role.rank
          }
          for (const perm of role.permissions) {
            permissionSet.add(perm.name)
          }
        }

        const warehouseIds = user.warehouses.map((w) => w.id)

        return {
          roles,
          highestRank,
          permissions: [...permissionSet],
          warehouseIds,
        }
      },
    })
  }

  static async clearAccessContext(userId: string): Promise<void> {
    await cache.delete({ key: `user:${userId}:access` })
    logger.info('AccessContext cache cleared', { userId })
  }

  async registerCustomer(request: RegisterRequest, actor?: User, ctx?: HttpContext) {
    const user = await User.findBy('email', request.email)

    if (user) {
      logger.error('User already exists', user)
      throw new Exception('Email is already in use.', { status: 409 })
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

  async sendResetPasswordEmail(email: string) {
    const user = await User.findByOrFail('email', email)

    const token = string.generateRandom(64)
    const expiresAt = DateTime.now().plus({ hours: 1 })

    user.passwordResetToken = token
    user.passwordResetTokenExpiresAt = expiresAt
    await user.save()

    const resetUrl = `${env.get('FRONTEND_URL')}/reset-password?token=${token}`

    await mail.send((message) => {
      message
        .to(email)
        .from(env.get('MAIL_FROM_ADDRESS'))
        .subject('Reset your password')
        .html(
          `<p>Click <a href="${resetUrl}">here</a> to reset your password. Link expires in 1 hour.</p>`
        )
    })
  }
}
