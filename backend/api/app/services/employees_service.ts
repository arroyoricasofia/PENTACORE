import type {
  CreateEmployeeRequest,
  EmployeeIndexRequest,
  EmployeeIndexNamesRequest,
  UpdateEmployeeRequest,
  TemporaryRoleAssignmentRequest,
  TemporaryRoleAssignmentUpdate,
  TemporaryRoleRevocation,
} from '@pentacore/validators'
import logger from '@adonisjs/core/services/logger'
import User from '#models/user'
import { Exception } from '@adonisjs/core/exceptions'
import { normalize } from '@pentacore/utils'
import { DateTime } from 'luxon'
import { UserType, WarehouseScope } from '@pentacore/models'
import Role from '#models/role'
import db from '@adonisjs/lucid/services/db'
import AuditService from '#services/audit_service'
import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import { AuthService } from '#services/auth_service'
import UserRole from '#models/user_role'
import UserLogin from '#models/user_login'
import { NotificationsService } from '#services/notifications_service'
import { generateTemporaryPassword } from '#helpers/generate_temporary_password'

import env from '#start/env'

@inject()
export class EmployeesService {
  constructor(
    protected audit: AuditService,
    protected notifications: NotificationsService,
    protected authService: AuthService
  ) {}

  async employeesIndex(request: EmployeeIndexRequest, requester?: User) {
    logger.info('retrieving employees index', request)
    const employees = User.query().where('userType', UserType.EMPLOYEE)

    if (request.role && request.role.length > 0) {
      employees.whereHas('roles', (innerQuery) => {
        innerQuery
          .whereIn('roles.slug', request.role!)
          .whereNull('user_roles.revoked_at')
          .where((q) => {
            q.whereNull('user_roles.expires_at').orWhere(
              'user_roles.expires_at',
              '>',
              DateTime.utc().toSQL()!
            )
          })
      })
    }

    employees.preload('roles')
    employees.preload('warehouses', (warehouseQuery) => {
      warehouseQuery.whereNull('warehouse_scopes.revoked_at').where((query) => {
        query
          .whereNull('warehouse_scopes.expires_at')
          .orWhere('warehouse_scopes.expires_at', '>', DateTime.utc().toSQL()!)
      })
    })

    if (requester && requester.warehouseScope === WarehouseScope.SPECIFIC) {
      const requesterWarehouseIds = (requester.warehouses ?? []).map((w) => w.id)

      if (requesterWarehouseIds.length === 0) {
        employees.whereRaw('1 = 0')
      } else {
        employees.whereHas('warehouses', (innerQuery) => {
          innerQuery
            .whereIn('warehouses.id', requesterWarehouseIds)
            .whereNull('warehouse_scopes.revoked_at')
            .where((q) => {
              q.whereNull('warehouse_scopes.expires_at').orWhere(
                'warehouse_scopes.expires_at',
                '>',
                DateTime.utc().toSQL()!
              )
            })
        })
      }
    }

    if (request.search) {
      employees.andWhere((q) => {
        q.whereILike('first_name', `%${request.search}%`)
          .orWhereILike('last_name', `%${request.search}%`)
          .orWhereILike('email', `%${request.search}%`)
      })
    }

    if (request.status) {
      const isActive = request.status === 'active'
      employees.andWhere('is_active', isActive)
    }

    const whArr = request.warehouses

    if (whArr && whArr.length > 0) {
      const activeWarehouseCondition = (innerQuery: any) => {
        innerQuery
          .whereIn('warehouses.id', whArr)
          .whereNull('warehouse_scopes.revoked_at')
          .where((q: any) => {
            q.whereNull('warehouse_scopes.expires_at').orWhere(
              'warehouse_scopes.expires_at',
              '>',
              DateTime.utc().toSQL()!
            )
          })
      }

      if (request.specificWarehouseOnly) {
        employees
          .andWhere('warehouseScope', WarehouseScope.SPECIFIC)
          .whereHas('warehouses', activeWarehouseCondition)
      } else {
        employees.andWhere((builder) => {
          builder.where('warehouseScope', WarehouseScope.ALL).orWhere((specificBuilder) => {
            specificBuilder
              .where('warehouseScope', WarehouseScope.SPECIFIC)
              .whereHas('warehouses', activeWarehouseCondition)
          })
        })
      }
    } else if (request.specificWarehouseOnly || request.scope === WarehouseScope.SPECIFIC) {
      employees.andWhere('warehouseScope', WarehouseScope.SPECIFIC)
    } else if (request.scope === WarehouseScope.ALL) {
      employees.andWhere('warehouseScope', WarehouseScope.ALL)
    }

    // ── Sorting ──────────────────────────────────────────────
    switch (request.sortBy) {
      case 'name_asc':
        employees.orderBy('first_name', 'asc').orderBy('last_name', 'asc')
        break
      case 'name_desc':
        employees.orderBy('first_name', 'desc').orderBy('last_name', 'desc')
        break
      case 'date_asc':
        employees.orderBy('created_at', 'asc')
        break
      case 'login_desc':
        // Sort by most recent successful login. Requires a correlated subquery
        // since last-login isn't a column on `users` — it's derived from `user_logins`.
        employees
          .select('users.*')
          .select(
            db.raw(`(
              SELECT MAX(created_at) FROM user_logins
              WHERE user_logins.user_id = users.id AND user_logins.status = 'success'
            ) as last_login_sort`)
          )
          .orderByRaw('last_login_sort DESC NULLS LAST')
        break
      case 'date_desc':
      default:
        employees.orderBy('created_at', 'desc')
        break
    }

    const page = request.page ?? 1
    const pageSize = request.pageSize ?? 10
    const paginatedEmployees = await employees.paginate(page, pageSize)
    logger.info('successfully retrieved employees index')

    const employeeIds = paginatedEmployees.all().map((e) => e.id)
    const latestLogins =
      employeeIds.length > 0
        ? await db
            .from('user_logins')
            .whereIn('user_id', employeeIds)
            .where('status', 'success')
            .distinctOn('user_id')
            .orderBy('user_id')
            .orderBy('created_at', 'desc')
            .select('user_id', 'ip_address')
        : []

    const loginIpMap = new Map(latestLogins.map((l) => [l.user_id, l.ip_address]))

    const serializedData = paginatedEmployees.all().map((employee) => {
      const s = employee.serialize({
        fields: [
          'id',
          'firstName',
          'lastName',
          'email',
          'isActive',
          'createdAt',
          'lastLoginAt',
          'warehouseScope',
        ],
        relations: {
          roles: { fields: ['roleName'] },
          warehouses: { fields: ['id'] },
        },
      })
      return {
        ...s,
        lastLoginIp: loginIpMap.get(employee.id) ?? null,
      }
    })

    return {
      meta: paginatedEmployees.getMeta(),
      data: serializedData,
    }
  }

  async indexNames(request?: EmployeeIndexNamesRequest) {
    logger.info('retrieving employees index names', { request })
    const employeesQuery = User.query()
      .preload('roles')
      .where('userType', UserType.EMPLOYEE)
      .select('id', 'first_name', 'last_name', 'user_type', 'warehouse_scope')
      .orderBy('first_name', 'asc')

    if (request?.scope) {
      employeesQuery.andWhere('warehouseScope', request.scope)
    } else if (request?.specificWarehouseOnly) {
      employeesQuery.andWhere('warehouseScope', WarehouseScope.SPECIFIC)
    }

    const employees = await employeesQuery.exec()
    logger.info('successfully retrieved employees index names')

    return employees.map((employee) =>
      employee.serialize({
        fields: ['id', 'firstName', 'lastName', 'userType', 'warehouseScope'],
        relations: {
          roles: { fields: ['roleName'] },
        },
      })
    )
  }

  async createEmployee(request: CreateEmployeeRequest, actor?: User, ctx?: HttpContext) {
    logger.info('Creating new employee', request)

    const existingUser = await User.query().where('email', request.email).select('email').first()

    if (existingUser) {
      logger.error('User already exists', existingUser)
      throw new Exception('User already exists', { status: 400 })
    }

    const trx = await db.transaction()

    try {
      const password = generateTemporaryPassword()
      const role = await Role.findOrFail(request.role, { client: trx })
      const isGlobalRole =
        role.rank >= 90 ||
        role.roleName.toLowerCase() === 'administrator' ||
        role.roleName.toLowerCase() === 'owner'

      const user = await User.create(
        {
          firstName: request.firstName,
          lastName: request.lastName,
          email: request.email,
          password: password,
          userType: UserType.EMPLOYEE,
          normalizedUsername: normalize(request.firstName, request.lastName),
          warehouseScope: isGlobalRole ? WarehouseScope.ALL : WarehouseScope.SPECIFIC,
        },
        { client: trx }
      )
      await UserRole.create(
        {
          userId: user.id,
          roleId: role.id,
          assignedBy: actor?.id ?? null,
          startsAt: DateTime.utc(),
          expiresAt: null,
        },
        { client: trx }
      )

      await trx.commit()

      logger.info('User created successfully', user)

      try {
        const portalUrl = env.get('PORTAL_URL') || 'http://localhost:4201'
        await this.authService.sendVerificationEmail(user, portalUrl)
      } catch (err) {
        logger.error('Failed to send initial employee verification email', err)
      }

      if (actor) {
        await this.audit.log(actor, {
          event: 'employee.created',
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

  async updateEmployee(
    userId: string,
    request: UpdateEmployeeRequest,
    actor?: User,
    ctx?: HttpContext
  ) {
    logger.info('Updating employee basic info', { userId, request })
    const employee = await User.query()
      .where('id', userId)
      .where('userType', UserType.EMPLOYEE)
      .firstOrFail()

    const oldValues = employee.toJSON()

    if (request.firstName) employee.firstName = request.firstName
    if (request.lastName) employee.lastName = request.lastName
    if (request.email) employee.email = request.email
    if (request.warehouseScope) employee.warehouseScope = request.warehouseScope

    if (request.firstName || request.lastName) {
      employee.normalizedUsername = normalize(employee.firstName, employee.lastName)
    }

    await employee.save()
    if (request.warehouseScope) {
      await AuthService.clearAccessContext(userId)
    }
    logger.info('Successfully updated employee basic info', userId)

    if (actor) {
      await this.audit.log(actor, {
        event: 'employee.updated',
        auditableType: 'User',
        auditableId: employee.id,
        oldValues,
        newValues: employee.toJSON(),
        ctx,
      })
    }

    return employee
  }

  async updateRole(userId: string, roleId: number, actor?: User, ctx?: HttpContext) {
    logger.info('Retrieving employee')

    const employee = await User.query()
      .preload('roles')
      .preload('warehouses', (warehouseQuery) => {
        warehouseQuery.whereNull('warehouse_scopes.revoked_at').where((query) => {
          query
            .whereNull('warehouse_scopes.expires_at')
            .orWhere('warehouse_scopes.expires_at', '>', DateTime.utc().toSQL()!)
        })
      })
      .where('id', userId)
      .where('userType', UserType.EMPLOYEE)
      .firstOrFail()

    const activeTemporaryRole = await UserRole.query()
      .where('userId', userId)
      .whereNotNull('expiresAt')
      .whereNull('revokedAt')
      .where('startsAt', '<=', DateTime.utc().toSQL()!)
      .where('expiresAt', '>', DateTime.utc().toSQL()!)
      .first()

    if (activeTemporaryRole) {
      throw new Exception('Remove all active temporary roles before changing the permanent role', {
        status: 409,
      })
    }

    const roleIds = employee.roles.map((role) => role.id)
    if (roleIds.includes(roleId)) {
      logger.warn('User already has this role', { userId, roleId })
      return employee
    }

    const role = await Role.findOrFail(roleId)

    const trx = await db.transaction()
    try {
      await UserRole.query({ client: trx }).where('userId', userId).whereNull('expiresAt').delete()

      await UserRole.create(
        {
          userId,
          roleId: role.id,
          assignedBy: actor?.id ?? null,
          startsAt: DateTime.utc(),
          expiresAt: null,
        },
        { client: trx }
      )

      await trx.commit()
    } catch (error) {
      await trx.rollback()
      throw error
    }

    await employee.load('roles')
    await AuthService.clearAccessContext(userId)

    logger.info('successfully updated user role', { userId, roleId })

    if (actor) {
      await this.audit.log(actor, {
        event: 'employee.role_updated',
        auditableType: 'User',
        auditableId: employee.id,
        newValues: { roleId },
        ctx,
      })
    }

    return employee
  }

  async resetPassword(userId: string, actor?: User, ctx?: HttpContext) {
    logger.info('Retrieving employee')
    const employee = await User.query()
      .where('id', userId)
      .andWhere('userType', UserType.EMPLOYEE)
      .firstOrFail()

    const password = generateTemporaryPassword()

    employee.password = password
    await employee.save()
    logger.info(`Employee password successfully reset for ${employee.email}`)

    if (actor) {
      await this.audit.log(actor, {
        event: 'employee.password_reset',
        auditableType: 'User',
        auditableId: employee.id,
        ctx,
      })
    }

    return password
  }

  async getEmployee(userId: string) {
    logger.info('Retrieving employee')

    const employee = await User.query()
      .preload('roles')
      .preload('warehouses', (warehouseQuery) => {
        warehouseQuery.whereNull('warehouse_scopes.revoked_at').where((query) => {
          query
            .whereNull('warehouse_scopes.expires_at')
            .orWhere('warehouse_scopes.expires_at', '>', DateTime.utc().toSQL()!)
        })
      })
      .preload('roles', (rolesQuery) => {
        rolesQuery.preload('permissions')
      })
      .where('id', userId)
      .firstOrFail()

    if (employee.userType !== UserType.EMPLOYEE) {
      logger.error('User is not an employee', userId)
      throw new Exception('User does not exist', { status: 400 })
    }

    const lastLogin = await UserLogin.query()
      .where('userId', userId)
      .where('status', 'success')
      .orderBy('createdAt', 'desc')
      .first()

    const serialized = employee.serialize()
    return {
      ...serialized,
      lastLoginIp: lastLogin?.ipAddress ?? null,
    }
  }

  async listTemporaryRoles(
    userId: string,
    params?: { page?: number; perPage?: number; status?: 'active' | 'inactive' }
  ) {
    await this.assertEmployee(userId)

    const query = UserRole.query()
      .where('userId', userId)
      .whereNotNull('expiresAt')
      .preload('role')
      .preload('assigner', (q) => q.select('id', 'firstName', 'lastName'))
      .orderBy('createdAt', 'desc')

    const now = DateTime.utc().toSQL()!
    if (params?.status === 'active') {
      query.whereNull('revokedAt').where('startsAt', '<=', now).where('expiresAt', '>', now)
    } else if (params?.status === 'inactive') {
      query.where((q) => q.whereNotNull('revokedAt').orWhere('expiresAt', '<=', now))
    }

    if (params?.page || params?.perPage) {
      const page = params.page ?? 1
      const perPage = params.perPage ?? 5
      const paginated = await query.paginate(page, perPage)
      return paginated.serialize()
    }

    return query
  }

  async assignTemporaryRole(
    userId: string,
    request: TemporaryRoleAssignmentRequest,
    actor: User,
    ctx?: HttpContext
  ) {
    const now = DateTime.utc()
    const expiresAt = request.durationMinutes
      ? now.plus({ minutes: request.durationMinutes })
      : DateTime.fromISO(request.expiresAt!, { setZone: true }).toUTC()

    if (!expiresAt.isValid || expiresAt <= now.plus({ minutes: 4 })) {
      throw new Exception('Expiration must be at least 5 minutes in the future', { status: 422 })
    }

    if (expiresAt > now.plus({ days: 30 })) {
      throw new Exception('Temporary roles cannot exceed 30 days', { status: 422 })
    }

    const trx = await db.transaction()
    let assignment: UserRole

    try {
      const employee = await User.query({ client: trx })
        .where('id', userId)
        .where('userType', UserType.EMPLOYEE)
        .forUpdate()
        .preload('roles')
        .firstOrFail()

      if (!employee.isActive) {
        throw new Exception('Temporary roles cannot be assigned to an inactive employee', {
          status: 409,
        })
      }

      const permanentRole = employee.roles[0]
      if (!permanentRole) {
        throw new Exception('Employee must have a permanent role', { status: 409 })
      }

      if (permanentRole.id === request.roleId) {
        throw new Exception('Temporary role must differ from the permanent role', { status: 409 })
      }

      const temporaryRole = await Role.findOrFail(request.roleId, { client: trx })
      if (temporaryRole.roleName.toLowerCase() === 'owner') {
        throw new Exception('This role cannot be assigned temporarily', { status: 422 })
      }

      let actorRank = 0
      if (actor.userType === UserType.ROOT || actor.userType === UserType.SYSTEM_ADMIN) {
        actorRank = 999999
      } else {
        await actor.load('roles')
        actorRank = Math.max(0, ...actor.roles.map((r) => r.rank || 0))
      }

      if (temporaryRole.rank >= actorRank) {
        throw new Exception(
          'You cannot assign a temporary role with a rank equal to or higher than your own rank',
          { status: 403 }
        )
      }

      const duplicateActiveRole = await UserRole.query({ client: trx })
        .where('userId', userId)
        .where('roleId', request.roleId)
        .whereNull('revokedAt')
        .where('startsAt', '<', expiresAt.toSQL()!)
        .where('expiresAt', '>', now.toSQL()!)
        .first()

      if (duplicateActiveRole) {
        throw new Exception('This temporary role is already active for the employee', {
          status: 409,
        })
      }

      assignment = await UserRole.create(
        {
          userId,
          roleId: request.roleId,
          baselineRoleId: permanentRole.id,
          assignedBy: actor.id,
          startsAt: now,
          expiresAt,
          reason: request.reason ?? null,
        },
        { client: trx }
      )

      await trx.commit()
    } catch (error) {
      await trx.rollback()
      throw error
    }

    await assignment.load('role')
    await assignment.load('assigner')
    await AuthService.clearAccessContext(userId)

    await this.audit.log(actor, {
      event: 'temporary_role.assigned',
      auditableType: 'UserRole',
      auditableId: assignment.id,
      newValues: assignment.toJSON(),
      ctx,
    })

    await this.notifications.create({
      userId,
      title: 'Temporary role assigned',
      content: `${assignment.role.roleName} access is active until ${expiresAt.toISO()}.`,
      actionUrl: `/accounts/edit/${userId}`,
      notificationType: 'TEMPORARY_ROLE_ASSIGNED',
    })

    return assignment
  }

  async updateTemporaryRole(
    userId: string,
    assignmentId: string,
    request: TemporaryRoleAssignmentUpdate,
    actor: User,
    ctx?: HttpContext
  ) {
    const assignment = await UserRole.query()
      .where('id', assignmentId)
      .where('userId', userId)
      .preload('role')
      .firstOrFail()

    const now = DateTime.utc()
    if (assignment.revokedAt || (assignment.expiresAt && assignment.expiresAt <= now)) {
      throw new Exception('Only active temporary roles can be updated', { status: 409 })
    }

    const expiresAt = request.durationMinutes
      ? now.plus({ minutes: request.durationMinutes })
      : DateTime.fromISO(request.expiresAt!, { setZone: true }).toUTC()

    if (!expiresAt.isValid || expiresAt <= now.plus({ minutes: 4 })) {
      throw new Exception('Expiration must be at least 5 minutes in the future', { status: 422 })
    }
    if (expiresAt > now.plus({ days: 30 })) {
      throw new Exception('Temporary roles cannot exceed 30 days', { status: 422 })
    }

    const oldValues = assignment.toJSON()
    assignment.expiresAt = expiresAt
    if (request.reason !== undefined) assignment.reason = request.reason
    assignment.expiringNotificationSentAt = null
    assignment.expiredNotificationSentAt = null
    await assignment.save()
    await AuthService.clearAccessContext(userId)

    await this.audit.log(actor, {
      event: 'temporary_role.expiration_changed',
      auditableType: 'UserRole',
      auditableId: assignment.id,
      oldValues,
      newValues: assignment.toJSON(),
      ctx,
    })

    return assignment
  }

  async revokeTemporaryRole(
    userId: string,
    assignmentId: string,
    request: TemporaryRoleRevocation,
    actor: User,
    ctx?: HttpContext
  ) {
    const assignment = await UserRole.query()
      .where('id', assignmentId)
      .where('userId', userId)
      .preload('role')
      .firstOrFail()

    if (assignment.revokedAt || (assignment.expiresAt && assignment.expiresAt <= DateTime.utc())) {
      throw new Exception('Temporary role is already inactive', { status: 409 })
    }

    const oldValues = assignment.toJSON()
    assignment.revokedAt = DateTime.utc()
    assignment.revokedBy = actor.id
    assignment.revocationReason = request.reason ?? null
    await assignment.save()
    await AuthService.clearAccessContext(userId)

    await this.audit.log(actor, {
      event: 'temporary_role.revoked',
      auditableType: 'UserRole',
      auditableId: assignment.id,
      oldValues,
      newValues: assignment.toJSON(),
      ctx,
    })

    await this.notifications.create({
      userId,
      title: 'Temporary role removed',
      content: `${assignment.role.roleName} access was removed. Your permanent role remains active.`,
      actionUrl: `/accounts/edit/${userId}`,
      notificationType: 'TEMPORARY_ROLE_REVOKED',
    })

    return assignment
  }

  private async assertEmployee(userId: string) {
    const employee = await User.query()
      .where('id', userId)
      .where('userType', UserType.EMPLOYEE)
      .first()
    if (!employee) throw new Exception('Employee does not exist', { status: 404 })
    return employee
  }

  async deleteEmployee(userId: string, actor?: User, ctx?: HttpContext) {
    logger.info('Deleting employee', userId)

    const employee = await User.findOrFail(userId)

    if (employee.userType !== UserType.EMPLOYEE) {
      logger.error('User is not an employee', userId)
      throw new Exception('User does not exist', { status: 400 })
    }

    const oldValues = employee.toJSON()
    await employee.softDelete()

    if (actor) {
      await this.audit.log(actor, {
        event: 'employee.deleted',
        auditableType: 'User',
        auditableId: employee.id,
        oldValues,
        ctx,
      })
    }
  }

  async setActive(userId: string, actor?: User, ctx?: HttpContext) {
    logger.info('Setting employee as active', userId)

    const employee = await User.query()
      .where('id', userId)
      .andWhere('userType', UserType.EMPLOYEE)
      .firstOrFail()

    const oldValues = employee.toJSON()
    employee.isActive = true
    await employee.save()

    logger.info('successfully set user %s  as active', userId)

    if (actor) {
      await this.audit.log(actor, {
        event: 'employee.activated',
        auditableType: 'User',
        auditableId: employee.id,
        oldValues,
        newValues: employee.toJSON(),
        ctx,
      })
    }
  }

  async setInactive(userId: string, actor?: User, ctx?: HttpContext) {
    logger.info('Setting employee as inactive', userId)

    const employee = await User.query()
      .where('id', userId)
      .andWhere('userType', UserType.EMPLOYEE)
      .firstOrFail()

    const oldValues = employee.toJSON()
    employee.isActive = false
    await employee.save()

    await UserRole.query()
      .where('userId', userId)
      .whereNotNull('expiresAt')
      .whereNull('revokedAt')
      .where('expiresAt', '>', DateTime.utc().toSQL()!)
      .update({
        revokedAt: DateTime.utc(),
        revokedBy: actor?.id ?? null,
        revocationReason: 'Employee deactivated',
      })
    await AuthService.clearAccessContext(userId)

    logger.info('successfully set user %s  as inactive', userId)

    if (actor) {
      await this.audit.log(actor, {
        event: 'employee.deactivated',
        auditableType: 'User',
        auditableId: employee.id,
        oldValues,
        newValues: employee.toJSON(),
        ctx,
      })
    }
  }
}
