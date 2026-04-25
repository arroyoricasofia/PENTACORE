import ReturnPolicy from '#models/return_policy'
import logger from '@adonisjs/core/services/logger'
import {
  type ReturnPolicyCreateRequest,
  type ReturnPolicyUpdateRequest,
} from '@pentacore/validators'
import * as DOMPurify from 'isomorphic-dompurify'
import AuditService from '#services/audit_service'
import type User from '#models/user'
import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'

@inject()
export default class ReturnPoliciesService {
  constructor(protected audit: AuditService) {}
  async getPolicies() {
    logger.info('fetching all return policies')
    return ReturnPolicy.query().orderBy('name', 'asc').select('id', 'name', 'content')
  }

  async getContent(id: number) {
    logger.info('fetching return policy content by id', { id })
    const content = await ReturnPolicy.query().where('id', id).select('content').first()
    if (!content) {
      logger.error('return policy not found', { id })
      throw new Error('Return policy not found')
    }
    return content
  }

  async createPolicy(request: ReturnPolicyCreateRequest, actor?: User, ctx?: HttpContext) {
    logger.info('creating new return policy', { name: request.name })
    const existingPolicy = await ReturnPolicy.query().where('name', request.name).first()
    if (existingPolicy) {
      logger.error('return policy with the same name already exists', { name: request.name })
      throw new Error('Return policy with the same name already exists')
    }

    const policy = await ReturnPolicy.create({
      name: request.name,
      content: DOMPurify.sanitize(request.content),
    })

    logger.info('return policy created successfully', { id: policy.id, name: request.name })

    if (actor) {
      await this.audit.log(actor, {
        event: 'catalog.return_policy_created',
        auditableType: 'ReturnPolicy',
        auditableId: policy.id.toString(),
        newValues: policy.toJSON(),
        ctx,
      })
    }

    return policy
  }

  async updatePolicy(
    id: number,
    request: ReturnPolicyUpdateRequest,
    actor?: User,
    ctx?: HttpContext
  ) {
    logger.info('updating return policy', { id })
    const policy = await ReturnPolicy.findOrFail(id)
    if (!policy) {
      logger.error('return policy not found', { id })
      throw new Error('Return policy not found')
    }
    const oldValues = policy.toJSON()
    policy.merge({
      name: request.name ?? policy.name,
      content: request.content ? DOMPurify.sanitize(request.content) : policy.content,
    })
    await policy.save()
    logger.info('return policy updated successfully', { id })

    if (actor) {
      await this.audit.log(actor, {
        event: 'catalog.return_policy_updated',
        auditableType: 'ReturnPolicy',
        auditableId: policy.id.toString(),
        oldValues,
        newValues: policy.toJSON(),
        ctx,
      })
    }

    return policy
  }

  async deletePolicy(id: number, actor?: User, ctx?: HttpContext) {
    logger.info('deleting return policy', { id })
    const policy = await ReturnPolicy.findOrFail(id)
    if (!policy) {
      logger.error('return policy not found', { id })
      throw new Error('Return policy not found')
    }
    const oldValues = policy.toJSON()
    await policy.delete()
    logger.info('return policy deleted successfully', { id })

    if (actor) {
      await this.audit.log(actor, {
        event: 'catalog.return_policy_deleted',
        auditableType: 'ReturnPolicy',
        auditableId: policy.id.toString(),
        oldValues,
        ctx,
      })
    }
  }
}
