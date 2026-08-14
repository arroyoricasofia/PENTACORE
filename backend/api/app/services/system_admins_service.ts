import { type CreateSystemAdminRequest } from '@pentacore/validators'
import logger from '@adonisjs/core/services/logger'
import { UserType } from '@pentacore/models'
import { normalize } from '@pentacore/utils'
import { DateTime } from 'luxon'
import User from '#models/user'
import db from '@adonisjs/lucid/services/db'
import { Exception } from '@adonisjs/core/exceptions'
import AuditService from '#services/audit_service'
import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import { generateTemporaryPassword } from '#helpers/generate_temporary_password'

@inject()
export class SystemAdminsService {
  constructor(protected audit: AuditService) {}
  async index(page: number = 1, pageSize: number = 10) {
    return User.query()
      .where('userType', UserType.SYSTEM_ADMIN)
      .select(['firstName', 'lastName', 'email', 'id', 'createdAt'])
      .orderBy('created_at', 'desc')
      .paginate(page, pageSize)
  }

  async show(userId: string) {
    return await User.query()
      .where('id', userId)
      .andWhere('userType', UserType.SYSTEM_ADMIN)
      .firstOrFail()
  }

  async store(request: CreateSystemAdminRequest, actor?: User, ctx?: HttpContext) {
    logger.info('Creating new system administrator', request)

    const existingUser = await User.query().where('email', request.email).select('email').first()

    if (existingUser) {
      logger.error('User already exists', existingUser)
      throw new Exception('User already exists', { status: 400 })
    }

    const trx = await db.transaction()

    try {
      const password = generateTemporaryPassword()

      const user = await User.create(
        {
          firstName: request.firstName,
          lastName: request.lastName,
          email: request.email,
          password: password,
          userType: UserType.SYSTEM_ADMIN,
          normalizedUsername: normalize(request.firstName, request.lastName),
          lastLoginAt: DateTime.now(),
        },
        { client: trx }
      )

      await trx.commit()

      logger.info('User created successfully', user)

      if (actor) {
        await this.audit.log(actor, {
          event: 'system_admin.created',
          auditableType: 'User',
          auditableId: user.id,
          newValues: user.toJSON(),
          ctx,
        })
      }

      return {
        ...user.serialize(),
        password: password,
      }
    } catch (error) {
      await trx.rollback()
      logger.error('Failed to create user', error)
      throw error
    }
  }

  async resetPassword(userId: string, actor?: User, ctx?: HttpContext) {
    logger.info('Retrieving system administrator')
    const admin = await User.query()
      .where('id', userId)
      .andWhere('userType', UserType.SYSTEM_ADMIN)
      .firstOrFail()
    const oldValues = admin.toJSON()

    const password = generateTemporaryPassword()

    admin.password = password
    await admin.save()

    if (actor) {
      await this.audit.log(actor, {
        event: 'system_admin.password_reset',
        auditableType: 'User',
        auditableId: admin.id,
        oldValues,
        newValues: admin.toJSON(),
        ctx,
      })
    }

    return password
  }

  async delete(userId: string, actor?: User, ctx?: HttpContext) {
    logger.info('Deleting system administrator', { userId })
    const admin = await User.query()
      .where('id', userId)
      .andWhere('userType', UserType.SYSTEM_ADMIN)
      .firstOrFail()
    const oldValues = admin.toJSON()

    await admin.delete()

    if (actor) {
      await this.audit.log(actor, {
        event: 'system_admin.deleted',
        auditableType: 'User',
        auditableId: admin.id,
        oldValues,
        ctx,
      })
    }
  }
}
