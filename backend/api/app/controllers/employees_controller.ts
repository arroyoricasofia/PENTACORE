import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import { EmployeesService } from '#services/employees_service'
import logger from '@adonisjs/core/services/logger'
import {
  CreateEmployeeRequestSchema,
  EmployeeIndexRequestSchema,
  EmployeeUpdateWarehouseScopeRequestSchema,
  UpdateEmployeeRequestSchema,
} from '@pentacore/validators'
import { z } from 'zod'

@inject()
export default class EmployeesController {
  constructor(protected employees: EmployeesService) {}
  async index({ request, response }: HttpContext) {
    logger.info('retrieving employees index', request.qs())
    const validateRequest = EmployeeIndexRequestSchema.safeParse(request.qs())

    if (!validateRequest.success) {
      logger.error('invalid employee index request', validateRequest.error)
      return response.badRequest(validateRequest.error)
    }

    const employees = await this.employees.employeesIndex(validateRequest.data)
    logger.info('successfully retrieved employees index')
    return response.ok(employees)
  }

  async indexNames({ request, response }: HttpContext) {
    logger.info('retrieving employees index names')
    const scope = request.qs().scope as string | undefined

    const employees = await this.employees.indexNames(scope)
    logger.info('successfully retrieved employees index names')
    return response.ok({ data: employees })
  }

  async store({ request, response }: HttpContext) {
    logger.info('creating new employee', request.body())

    const validateRequest = CreateEmployeeRequestSchema.safeParse(request.body())

    if (!validateRequest.success) {
      logger.error('Invalid create employee request', validateRequest.error)
      return response.badRequest(validateRequest.error)
    }

    return await this.employees.createEmployee(validateRequest.data)
  }

  async update({ params, request, response }: HttpContext) {
    logger.info('updating employee basic info', { params, body: request.body() })
    const validateId = z.uuid().safeParse(params.id)
    const validateRequest = UpdateEmployeeRequestSchema.safeParse(request.body())

    if (!validateId.success) {
      logger.error('invalid user Id', validateId.error)
      return response.badRequest(validateId.error)
    }

    if (!validateRequest.success) {
      logger.error('invalid update employee request', validateRequest.error)
      return response.badRequest(validateRequest.error)
    }

    const employee = await this.employees.updateEmployee(validateId.data, validateRequest.data)
    return response.ok(employee)
  }

  async show({ params, response }: HttpContext) {
    logger.info('retrieving employee', params)
    const validateId = z.uuid().safeParse(params.id)

    if (!validateId.success) {
      logger.error('invalid retrieve request', validateId.error)
      return response.badRequest(validateId.error)
    }

    const employee = await this.employees.getEmployee(validateId.data)
    return response.ok(employee)
  }

  async updateRole({ params, response }: HttpContext) {
    logger.info('updating employee role', { params })
    const validateId = z.uuid().safeParse(params.id)
    const validateRoleId = z.coerce.number().positive().safeParse(params.role_id)

    if (!validateId.success) {
      logger.error('invalid user Id', validateId.error)
      return response.badRequest(validateId.error)
    }

    if (!validateRoleId.success) {
      logger.error('invalid update role ID', validateRoleId.error)
      return response.badRequest(validateRoleId.error)
    }

    const employee = await this.employees.updateRole(validateId.data, validateRoleId.data)
    return response.ok(employee)
  }

  async updateWarehousePermission({ params, request, response }: HttpContext) {
    logger.info('updating employee role', { params, request: request.body() })
    const validateId = z.uuid().safeParse(params.id)
    const validateRequest = EmployeeUpdateWarehouseScopeRequestSchema.safeParse(request.body())

    if (!validateId.success) {
      logger.error('invalid user Id', validateId.error)
      return response.badRequest(validateId.error)
    }

    if (!validateRequest.success) {
      logger.error('invalid update warehouse scope request', validateRequest.error)
      return response.badRequest(validateRequest.error)
    }

    const employee = await this.employees.updateWarehousePermission(
      validateId.data,
      validateRequest.data
    )
    return response.ok(employee)
  }

  async resetPassword({ params, response }: HttpContext) {
    logger.info('resetting employee password', { params })
    const validateId = z.uuid().safeParse(params.id)

    if (!validateId.success) {
      logger.error('invalid user Id', validateId.error)
      return response.badRequest(validateId.error)
    }

    const password = await this.employees.resetPassword(validateId.data)
    return response.ok({ password })
  }

  async destroy({ params, response }: HttpContext) {
    logger.info('retrieving employee', params)
    const validateId = z.uuid().safeParse(params.id)

    if (!validateId.success) {
      logger.error('invalid retrieve request', validateId.error)
      return response.badRequest(validateId.error)
    }

    await this.employees.deleteEmployee(validateId.data)
    return response.noContent()
  }

  async setActive({ params, response }: HttpContext) {
    logger.info('received request to set user as active', params.is)
    const validateId = z.uuid().safeParse(params.id)

    if (!validateId.success) {
      logger.error('invalid retrieve request', validateId.error)
      return response.badRequest(validateId.error)
    }

    await this.employees.setActive(validateId.data)
    return response.noContent()
  }

  async setInactive({ params, response }: HttpContext) {
    logger.info('received request to set user as inactive', params.id)
    const validateId = z.uuid().safeParse(params.id)

    if (!validateId.success) {
      logger.error('invalid retrieve request', validateId.error)
      return response.badRequest(validateId.error)
    }

    await this.employees.setInactive(validateId.data)
    return response.noContent()
  }
}
