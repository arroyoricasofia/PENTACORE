import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import ReturnPoliciesService from '#services/return_policies_service'
import {
  ReturnPolicyCreateRequestSchema,
  ReturnPolicyUpdateRequestSchema,
} from '@pentacore/validators'
import { z } from 'zod'
import logger from '@adonisjs/core/services/logger'

@inject()
export default class ReturnPoliciesController {
  constructor(protected returnPolicies: ReturnPoliciesService) {}
  async index({}: HttpContext) {
    logger.info('Fetching return policies')
    return this.returnPolicies.getPolicies()
  }

  async store({ request, response }: HttpContext) {
    logger.info('Creating a new return policy with data: %o', request.body())
    const validateRequest = ReturnPolicyCreateRequestSchema.safeParse(request.body())

    if (!validateRequest.success) {
      logger.error('Validation failed for return policy creation: %o', validateRequest.error)
      return response.badRequest(validateRequest.error)
    }

    const policy = await this.returnPolicies.createPolicy(validateRequest.data)
    return response.created(policy)
  }

  async show({ params, response }: HttpContext) {
    logger.info('Fetching return policy with ID: %d', params.id)
    const validateId = z.coerce.number().parse(params.id)

    if (!validateId) {
      logger.error('Invalid ID provided for fetching return policy: %o', params.id)
      return response.badRequest({ error: 'Invalid ID' })
    }

    const content = await this.returnPolicies.getContent(validateId)
    return response.ok(content)
  }

  async update({ params, request, response }: HttpContext) {
    logger.info('Updating return policy with data: %o', request.body())
    const validateId = z.coerce.number().parse(params.id)

    if (!validateId) {
      logger.error('Invalid ID provided for updating return policy: %o', params.id)
      return response.badRequest({ error: 'Invalid ID' })
    }

    const validateRequest = ReturnPolicyUpdateRequestSchema.safeParse(request.body())
    if (!validateRequest.success) {
      return response.badRequest(validateRequest.error)
    }

    const policy = await this.returnPolicies.updatePolicy(validateId, validateRequest.data)
    return response.ok(policy)
  }

  async destroy({ params, response }: HttpContext) {
    logger.info('Deleting return policy with ID: %d', params.id)
    const validateId = z.coerce.number().parse(params.id)

    if (!validateId) {
      logger.error('Invalid ID provided for deleting return policy: %o', params.id)
      return response.badRequest({ error: 'Invalid ID' })
    }

    await this.returnPolicies.deletePolicy(validateId)
    return response.noContent()
  }
}
