import type {
  CreateEmployeeRequest,
  EmployeeIndexRequest,
  EmployeeUpdateWarehouseScopeRequest,
  UpdateEmployeeRequest,
} from '@pentacore/validators'
import logger from '@adonisjs/core/services/logger'
import User from '#models/user'
import { Exception } from '@adonisjs/core/exceptions'
import { normalize } from '@pentacore/utils'
import { DateTime } from 'luxon'
import crypto from 'node:crypto'
import { UserType, WarehouseScope } from '@pentacore/models'
import Role from '#models/role'
import db from '@adonisjs/lucid/services/db'

export class EmployeesService {
  async employeesIndex(request: EmployeeIndexRequest & { search?: string; status?: string }) {
    logger.info('retrieving employees index', request)
    const employees = User.query()
      .preload('roles')
      .preload('warehouses')
      .where('userType', UserType.EMPLOYEE)
      .orderBy('created_at', 'desc')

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

    if (request.role && request.role.length > 0) {
      employees.whereHas('roles', (innerQuery) => {
        innerQuery.whereIn('roles.id', request.role!)
      })
    }

    if (request.scope === WarehouseScope.SPECIFIC) {
      employees.andWhere('warehouseScope', WarehouseScope.SPECIFIC)

      const whArr = request.warehouses
      if (whArr && whArr.length > 0) {
        employees.whereHas('warehouses', (innerQuery) => {
          innerQuery.whereIn('id', whArr)
        })
      }
    }

    const paginatedEmployees = await employees.paginate(request.page, 20)
    logger.info('successfully retrieved employees index')

    // Simplify: serialize the paginator directly.
    // Lucid's paginator.serialize() returns { meta: {...}, data: [...] }
    return paginatedEmployees.serialize({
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
        roles: {
          fields: ['roleName'],
        },
        warehouses: {
          fields: ['id'],
        },
      },
    })
  }

  async indexNames(scope?: string) {
    logger.info('retrieving employees index names', { scope })
    const employeesQuery = User.query()
      .preload('roles')
      .where('userType', UserType.EMPLOYEE)
      .select('id', 'first_name', 'last_name', 'user_type', 'warehouse_scope')
      .orderBy('first_name', 'asc')

    if (scope) {
      employeesQuery.andWhere('warehouseScope', scope)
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

  async createEmployee(request: CreateEmployeeRequest) {
    logger.info('Creating new employee', request)

    const existingUser = await User.query().where('email', request.email).select('email').first()

    if (existingUser) {
      logger.error('User already exists', existingUser)
      throw new Exception('User already exists', { status: 400 })
    }

    const trx = await db.transaction()

    try {
      const password = crypto.randomBytes(8).toString('base64url')

      const user = await User.create(
        {
          firstName: request.firstName,
          lastName: request.lastName,
          email: request.email,
          password: password,
          userType: UserType.EMPLOYEE,
          normalizedUsername: normalize(request.firstName, request.lastName),
          lastLoginAt: DateTime.now(),
          warehouseScope: request.scope,
        },
        { client: trx }
      )

      const role = await Role.findOrFail(request.role, { client: trx })
      await user.related('roles').attach([role.id], trx)

      if (request.scope === WarehouseScope.SPECIFIC && request.warehouses) {
        await user.related('warehouses').attach(request.warehouses, trx)
      }

      await trx.commit()

      logger.info('User created successfully', user)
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

  async updateEmployee(userId: string, request: UpdateEmployeeRequest) {
    logger.info('Updating employee basic info', { userId, request })
    const employee = await User.query()
      .where('id', userId)
      .where('userType', UserType.EMPLOYEE)
      .firstOrFail()

    if (request.firstName) employee.firstName = request.firstName
    if (request.lastName) employee.lastName = request.lastName
    if (request.email) employee.email = request.email

    if (request.firstName || request.lastName) {
      employee.normalizedUsername = normalize(employee.firstName, employee.lastName)
    }

    await employee.save()
    logger.info('Successfully updated employee basic info', userId)
    return employee
  }

  async updateRole(userId: string, roleId: number) {
    logger.info('Retrieving employee')

    const employee = await User.query()
      .preload('roles')
      .preload('warehouses')
      .where('id', userId)
      .where('userType', UserType.EMPLOYEE)
      .firstOrFail()

    const roleIds = employee.roles.map((role) => role.id)
    if (roleIds.includes(roleId)) {
      logger.warn('User already has this role', { userId, roleId })
      return employee
    }

    const role = await Role.findOrFail(roleId)
    await employee.related('roles').sync([role.id])
    await employee.save()

    await employee.load('roles')

    logger.info('successfully updated user role', { userId, roleId })
    return employee
  }

  async updateWarehousePermission(userId: string, request: EmployeeUpdateWarehouseScopeRequest) {
    logger.info('Retrieving employee')

    const employee = await User.query()
      .where('id', userId)
      .where('userType', UserType.EMPLOYEE)
      .firstOrFail()

    if (request.scope === WarehouseScope.ALL) {
      if (employee.warehouseScope === WarehouseScope.ALL) {
        logger.info('user already has this scope')
        await employee.load('warehouses')
        return employee
      }

      const trx = await db.transaction()

      try {
        employee.useTransaction(trx).warehouseScope = WarehouseScope.ALL
        await employee.useTransaction(trx).related('warehouses').detach()
        await employee.useTransaction(trx).save()
        await trx.commit()

        await employee.load('warehouses')
        logger.info('successfully updated warehouse scope', { userId, scope: WarehouseScope.ALL })

        return employee
      } catch (error) {
        logger.error(error)
        await trx.rollback()
        throw error
      }
    }

    const trx = await db.transaction()

    try {
      if (employee.warehouseScope !== WarehouseScope.SPECIFIC) {
        employee.useTransaction(trx).warehouseScope = WarehouseScope.SPECIFIC
      }

      await employee.useTransaction(trx).save()
      await employee.useTransaction(trx).related('warehouses').sync(request.warehouses)

      await trx.commit()

      await employee.load('warehouses')

      logger.info('successfully updated user warehouseScope', {
        userId,
        scope: WarehouseScope.SPECIFIC,
        warehouses: request.warehouses,
      })

      return employee
    } catch (error) {
      logger.error(error)
      await trx.rollback()
      throw error
    }
  }

  async resetPassword(userId: string) {
    logger.info('Retrieving employee')
    const employee = await User.query()
      .where('id', userId)
      .andWhere('userType', UserType.EMPLOYEE)
      .firstOrFail()

    const password = crypto.randomBytes(8).toString('base64url')

    employee.password = password
    await employee.save()
    logger.info(`Employee password successfully reset for ${employee.email}`)
    return password
  }

  async getEmployee(userId: string) {
    logger.info('Retrieving employee')

    const employee = await User.query()
      .preload('roles')
      .preload('warehouses')
      .preload('roles', (rolesQuery) => {
        rolesQuery.preload('permissions')
      })
      .where('id', userId)
      .firstOrFail()

    if (employee.userType !== UserType.EMPLOYEE) {
      logger.error('User is not an employee', userId)
      throw new Exception('User does not exist', { status: 400 })
    }

    return employee
  }

  async deleteEmployee(userId: string) {
    logger.info('Deleting employee', userId)

    const employee = await User.findOrFail(userId)

    if (employee.userType !== UserType.EMPLOYEE) {
      logger.error('User is not an employee', userId)
      throw new Exception('User does not exist', { status: 400 })
    }

    await employee.softDelete()
  }

  async setActive(userId: string) {
    logger.info('Setting employee as active', userId)

    const employee = await User.query()
      .where('id', userId)
      .andWhere('userType', UserType.EMPLOYEE)
      .firstOrFail()

    employee.isActive = true
    await employee.save()

    logger.info('successfully set user %s  as active', userId)
  }

  async setInactive(userId: string) {
    logger.info('Setting employee as inactive', userId)

    const employee = await User.query()
      .where('id', userId)
      .andWhere('userType', UserType.EMPLOYEE)
      .firstOrFail()

    employee.isActive = false
    await employee.save()

    logger.info('successfully set user %s  as inactive', userId)
  }
}
