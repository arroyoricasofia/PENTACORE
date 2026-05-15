import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import ReturnPoliciesService from '#services/return_policies_service'
import {
  ReturnPolicyCreateRequestSchema,
  ReturnPolicyUpdateRequestSchema,
} from '@pentacore/validators'
import { z } from 'zod'
import UnifiedPolicy from '#policies/unified_policy'
import { PermissionAction } from '@pentacore/models'

@inject()
export default class ReturnPoliciesController {
  constructor(protected returnPolicies: ReturnPoliciesService) {}
  async index({ logger, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.RETURN_POLICY_READ)
    logger.trace('Fetching return policies')
    return this.returnPolicies.getPolicies()
  }

  async store({ logger, request, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.RETURN_POLICY_MANAGE)
    logger.trace('Creating a new return policy with data: %o', request.body())
    const validateRequest = ReturnPolicyCreateRequestSchema.safeParse(request.body())

    if (!validateRequest.success) {
      logger.warn('Validation failed for return policy creation: %o', validateRequest.error.message)
      return response.badRequest(validateRequest.error.message)
    }

    const policy = await this.returnPolicies.createPolicy(validateRequest.data)
    return response.created(policy)
  }

  async show({ logger, params, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.RETURN_POLICY_READ)
    logger.trace('Fetching return policy with ID: %d', params.id)
    const validateId = z.coerce.number().parse(params.id)

    if (!validateId) {
      logger.warn('Invalid ID provided for fetching return policy: %o', params.id)
      return response.badRequest({ error: 'Invalid ID' })
    }

    const content = await this.returnPolicies.getContent(validateId)
    return response.ok(content)
  }

  async update({ logger, params, request, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.RETURN_POLICY_MANAGE)
    logger.trace('Updating return policy with data: %o', request.body())
    const validateId = z.coerce.number().parse(params.id)

    if (!validateId) {
      logger.warn('Invalid ID provided for updating return policy: %o', params.id)
      return response.badRequest({ error: 'Invalid ID' })
    }

    const validateRequest = ReturnPolicyUpdateRequestSchema.safeParse(request.body())
    if (!validateRequest.success) {
      return response.badRequest(validateRequest.error.message)
    }

    const policy = await this.returnPolicies.updatePolicy(validateId, validateRequest.data)
    return response.ok(policy)
  }

  async destroy({ logger, params, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.RETURN_POLICY_MANAGE)
    logger.trace('Deleting return policy with ID: %d', params.id)
    const validateId = z.coerce.number().parse(params.id)

    if (!validateId) {
      logger.warn('Invalid ID provided for deleting return policy: %o', params.id)
      return response.badRequest({ error: 'Invalid ID' })
    }

    await this.returnPolicies.deletePolicy(validateId)
    return response.noContent()
  }
}
