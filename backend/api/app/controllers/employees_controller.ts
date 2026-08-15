import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import { EmployeesService } from '#services/employees_service'
import {
  CreateEmployeeRequestSchema,
  EmployeeIndexRequestSchema,
  EmployeeIndexNamesRequestSchema,
  UpdateEmployeeRequestSchema,
  TemporaryRoleAssignmentRequestSchema,
  TemporaryRoleAssignmentUpdateSchema,
  TemporaryRoleRevocationSchema,
} from '@pentacore/validators'
import { z } from 'zod'
import UnifiedPolicy from '#policies/unified_policy'
import { PermissionAction } from '@pentacore/models'
import { DateTime } from 'luxon'

@inject()
export default class EmployeesController {
  constructor(protected employees: EmployeesService) {}
  async index({ logger, request, response, bouncer, auth }: HttpContext) {
    logger.trace('retrieving employees index', request.qs())
    await bouncer.with(UnifiedPolicy).authorize('action')
    const validateRequest = EmployeeIndexRequestSchema.safeParse(request.qs())

    if (!validateRequest.success) {
      logger.warn('invalid employee index request', validateRequest.error.message)
      return response.badRequest(validateRequest.error.message)
    }

    const user = auth.user!
    await user.load('warehouses', (warehouseQuery) => {
      warehouseQuery.whereNull('warehouse_scopes.revoked_at').where((q) => {
        q.whereNull('warehouse_scopes.expires_at').orWhere(
          'warehouse_scopes.expires_at',
          '>',
          DateTime.utc().toSQL()!
        )
      })
    })

    const employees = await this.employees.employeesIndex(validateRequest.data, user)
    logger.info('successfully retrieved employees index')
    return response.ok(employees)
  }

  async indexNames({ logger, request, response, bouncer }: HttpContext) {
    logger.trace('retrieving employees index names', request.qs())
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.EMPLOYEE_READ)
    const validateRequest = EmployeeIndexNamesRequestSchema.safeParse(request.qs())

    if (!validateRequest.success) {
      logger.warn('invalid employee index names request', validateRequest.error.message)
      return response.badRequest(validateRequest.error.message)
    }

    const employees = await this.employees.indexNames(validateRequest.data)
    logger.info('successfully retrieved employees index names')
    return response.ok({ data: employees })
  }

  async store({ logger, request, response, bouncer }: HttpContext) {
    logger.trace('creating new employee', request.body())
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.EMPLOYEE_MANAGE)
    const validateRequest = CreateEmployeeRequestSchema.safeParse(request.body())

    if (!validateRequest.success) {
      logger.warn('Invalid create employee request', validateRequest.error.message)
      return response.badRequest(validateRequest.error.message)
    }

    return await this.employees.createEmployee(validateRequest.data)
  }

  async update(ctx: HttpContext) {
    const { logger, params, request, response, bouncer, auth } = ctx
    logger.trace('updating employee basic info', { params, body: request.body() })
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.EMPLOYEE_MANAGE)
    const validateId = z.uuid().safeParse(params.id)
    const validateRequest = UpdateEmployeeRequestSchema.safeParse(request.body())

    if (!validateId.success) {
      logger.error('invalid user Id', validateId.error)
      return response.badRequest(validateId.error)
    }

    if (!validateRequest.success) {
      logger.error('invalid update employee request', validateRequest.error.message)
      return response.badRequest(validateRequest.error.message)
    }

    const employee = await this.employees.updateEmployee(
      validateId.data,
      validateRequest.data,
      auth.user!,
      ctx
    )
    return response.ok(employee)
  }

  async show({ logger, params, response, bouncer }: HttpContext) {
    logger.trace('retrieving employee', params)
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.EMPLOYEE_READ)
    const validateId = z.uuid().safeParse(params.id)

    if (!validateId.success) {
      logger.error('invalid retrieve request', validateId.error)
      return response.badRequest(validateId.error)
    }

    const employee = await this.employees.getEmployee(validateId.data)
    return response.ok(employee)
  }

  async updateRole(ctx: HttpContext) {
    const { logger, params, response, bouncer, auth } = ctx
    logger.trace('updating employee role', { params })
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.EMPLOYEE_MANAGE)
    const validateId = z.uuid().safeParse(params.id)
    const validateRoleId = z.coerce.number().positive().safeParse(params.role_id)

    if (!validateId.success) {
      logger.warn('invalid user Id', validateId.error)
      return response.badRequest(validateId.error)
    }

    if (!validateRoleId.success) {
      logger.warn('invalid update role ID', validateRoleId.error)
      return response.badRequest(validateRoleId.error)
    }

    const employee = await this.employees.updateRole(
      validateId.data,
      validateRoleId.data,
      auth.user!,
      ctx
    )
    return response.ok(employee)
  }

  async temporaryRoles(ctx: HttpContext) {
    const { params, request, response, bouncer } = ctx
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.EMPLOYEE_MANAGE)
    const employeeId = z.uuid().safeParse(params.id)
    if (!employeeId.success) return response.badRequest(employeeId.error)

    const page = request.input('page') ? Number(request.input('page')) : undefined
    const perPage = request.input('perPage') ? Number(request.input('perPage')) : undefined
    const status = request.input('status') as 'active' | 'inactive' | undefined

    const result = await this.employees.listTemporaryRoles(employeeId.data, {
      page,
      perPage,
      status,
    })

    if ('meta' in result) {
      return response.ok(result)
    }

    return response.ok({ data: result })
  }

  async assignTemporaryRole(ctx: HttpContext) {
    const { params, request, response, auth, bouncer } = ctx
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.EMPLOYEE_MANAGE)
    const employeeId = z.uuid().safeParse(params.id)
    const payload = TemporaryRoleAssignmentRequestSchema.safeParse(request.body())
    if (!employeeId.success || !payload.success) {
      return response.badRequest({
        employeeId: employeeId.success ? null : employeeId.error,
        payload: payload.success ? null : payload.error,
      })
    }

    const assignment = await this.employees.assignTemporaryRole(
      employeeId.data,
      payload.data,
      auth.user!,
      ctx
    )
    return response.created({ data: assignment })
  }

  async updateTemporaryRole(ctx: HttpContext) {
    const { params, request, response, auth, bouncer } = ctx
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.EMPLOYEE_MANAGE)
    const employeeId = z.uuid().safeParse(params.id)
    const assignmentId = z.string().uuid().safeParse(params.assignment_id)
    const payload = TemporaryRoleAssignmentUpdateSchema.safeParse(request.body())
    if (!employeeId.success || !assignmentId.success || !payload.success) {
      return response.badRequest({
        employeeId: employeeId.success ? null : employeeId.error,
        assignmentId: assignmentId.success ? null : assignmentId.error,
        payload: payload.success ? null : payload.error,
      })
    }

    const assignment = await this.employees.updateTemporaryRole(
      employeeId.data,
      assignmentId.data,
      payload.data,
      auth.user!,
      ctx
    )
    return response.ok({ data: assignment })
  }

  async revokeTemporaryRole(ctx: HttpContext) {
    const { params, request, response, auth, bouncer } = ctx
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.EMPLOYEE_MANAGE)
    const employeeId = z.uuid().safeParse(params.id)
    const assignmentId = z.uuid().safeParse(params.assignment_id)
    const payload = TemporaryRoleRevocationSchema.safeParse(request.body())
    if (!employeeId.success || !assignmentId.success || !payload.success) {
      return response.badRequest('Invalid temporary role revocation')
    }

    const assignment = await this.employees.revokeTemporaryRole(
      employeeId.data,
      assignmentId.data,
      payload.data,
      auth.user!,
      ctx
    )
    return response.ok({ data: assignment })
  }

  async resetPassword(ctx: HttpContext) {
    const { logger, params, response, bouncer, auth } = ctx
    logger.trace('resetting employee password', { params })
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.EMPLOYEE_MANAGE)
    const validateId = z.uuid().safeParse(params.id)

    if (!validateId.success) {
      logger.warn('invalid user Id', validateId.error)
      return response.badRequest(validateId.error)
    }

    const password = await this.employees.resetPassword(validateId.data, auth.user!, ctx)
    return response.ok({ password })
  }

  async destroy({ logger, params, response, bouncer }: HttpContext) {
    logger.trace('retrieving employee', params)
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.EMPLOYEE_MANAGE)
    const validateId = z.uuid().safeParse(params.id)

    if (!validateId.success) {
      logger.warn('invalid retrieve request', validateId.error)
      return response.badRequest(validateId.error)
    }

    await this.employees.deleteEmployee(validateId.data)
    return response.noContent()
  }

  async setActive({ logger, params, response, bouncer }: HttpContext) {
    logger.trace('received request to set user as active', params.is)
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.EMPLOYEE_MANAGE)
    const validateId = z.uuid().safeParse(params.id)

    if (!validateId.success) {
      logger.warn('invalid retrieve request', validateId.error)
      return response.badRequest(validateId.error)
    }

    await this.employees.setActive(validateId.data)
    return response.noContent()
  }

  async setInactive(ctx: HttpContext) {
    const { logger, params, response, bouncer, auth } = ctx
    logger.trace('received request to set user as inactive', params.id)
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.EMPLOYEE_MANAGE)
    const validateId = z.uuid().safeParse(params.id)

    if (!validateId.success) {
      logger.warn('invalid retrieve request', validateId.error)
      return response.badRequest(validateId.error)
    }

    await this.employees.setInactive(validateId.data, auth.user!, ctx)
    return response.noContent()
  }
}
