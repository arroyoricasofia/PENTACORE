import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import { EmployeesService } from '#services/employees_service'
import {
  CreateEmployeeRequestSchema,
  EmployeeIndexRequestSchema,
  EmployeeUpdateWarehouseScopeRequestSchema,
  UpdateEmployeeRequestSchema,
} from '@pentacore/validators'
import { z } from 'zod'
import UnifiedPolicy from '#policies/unified_policy'
import { PermissionAction } from '@pentacore/models'

@inject()
export default class EmployeesController {
  constructor(protected employees: EmployeesService) {}
  async index({ logger, request, response, bouncer }: HttpContext) {
    logger.trace('retrieving employees index', request.qs())
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.EMPLOYEE_READ)
    const validateRequest = EmployeeIndexRequestSchema.safeParse(request.qs())

    if (!validateRequest.success) {
      logger.warn('invalid employee index request', validateRequest.error.message)
      return response.badRequest(validateRequest.error.message)
    }

    const employees = await this.employees.employeesIndex(validateRequest.data)
    logger.info('successfully retrieved employees index')
    return response.ok(employees)
  }

  async indexNames({ logger, request, response, bouncer }: HttpContext) {
    logger.trace('retrieving employees index names')
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.EMPLOYEE_READ)
    const scope = request.qs().scope as string | undefined

    const employees = await this.employees.indexNames(scope)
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

  async update({ logger, params, request, response, bouncer }: HttpContext) {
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

    const employee = await this.employees.updateEmployee(validateId.data, validateRequest.data)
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

  async updateRole({ logger, params, response, bouncer }: HttpContext) {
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

    const employee = await this.employees.updateRole(validateId.data, validateRoleId.data)
    return response.ok(employee)
  }

  async updateWarehousePermission({ logger, params, request, response, bouncer }: HttpContext) {
    logger.trace('updating employee role', { params, request: request.body() })
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.EMPLOYEE_MANAGE)
    const validateId = z.uuid().safeParse(params.id)
    const validateRequest = EmployeeUpdateWarehouseScopeRequestSchema.safeParse(request.body())

    if (!validateId.success) {
      logger.warn('invalid user Id', validateId.error)
      return response.badRequest(validateId.error)
    }

    if (!validateRequest.success) {
      logger.warn('invalid update warehouse scope request', validateRequest.error.message)
      return response.badRequest(validateRequest.error.message)
    }

    const employee = await this.employees.updateWarehousePermission(
      validateId.data,
      validateRequest.data
    )
    return response.ok(employee)
  }

  async resetPassword({ logger, params, response, bouncer }: HttpContext) {
    logger.trace('resetting employee password', { params })
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.EMPLOYEE_MANAGE)
    const validateId = z.uuid().safeParse(params.id)

    if (!validateId.success) {
      logger.warn('invalid user Id', validateId.error)
      return response.badRequest(validateId.error)
    }

    const password = await this.employees.resetPassword(validateId.data)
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

  async setInactive({ logger, params, response, bouncer }: HttpContext) {
    logger.trace('received request to set user as inactive', params.id)
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.EMPLOYEE_MANAGE)
    const validateId = z.uuid().safeParse(params.id)

    if (!validateId.success) {
      logger.warn('invalid retrieve request', validateId.error)
      return response.badRequest(validateId.error)
    }

    await this.employees.setInactive(validateId.data)
    return response.noContent()
  }
}
