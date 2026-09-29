import { type HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import ConversationsService from '#services/conversations_service'
import { z } from 'zod'
import {
  ConversationsIndexRequestSchema,
  CreateConversationRequestSchema,
} from '@pentacore/validators'
import UnifiedPolicy from '#policies/unified_policy'
import { PermissionAction } from '@pentacore/models'

@inject()
export default class ConversationController {
  constructor(protected conversations: ConversationsService) {}

  async index({ logger, request, response, auth, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('customerOrAction', PermissionAction.CHAT_READ)
    logger.trace('Retrieving conversations index', { request, response })
    const validateRequest = ConversationsIndexRequestSchema.safeParse(request.qs())

    if (!validateRequest.success) {
      logger.warn('Invalid conversation index request', { request, response })
      return response.badRequest(validateRequest.error.message)
    }

    try {
      const user = auth.user
      const result = await this.conversations.list(validateRequest.data, user?.id)
      logger.info('Successfully retrieved conversations index', result)
      return response.ok({ data: result })
    } catch (error) {
      logger.error('Unable to retrieve conversations index', error)
      return response.internalServerError({ message: 'Unable to retrieve conversations index' })
    }
  }

  async show({ logger, params, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('customerOrAction', PermissionAction.CHAT_READ)
    logger.trace('Retrieving conversation show', { params })
    const validateId = z.uuid().safeParse(params.id)

    if (!validateId.success) {
      logger.warn('Invalid conversation ID', { params, error: validateId.error })
      return response.badRequest(validateId.error)
    }

    try {
      const result = await this.conversations.get(validateId.data)
      logger.info('Successfully retrieved conversation', result)
      return response.ok(result)
    } catch (error) {
      logger.error('Unable to retrieve conversation', error)
      return response.internalServerError({ message: 'Unable to retrieve conversation' })
    }
  }

  async store({ logger, request, auth, response }: HttpContext) {
    logger.trace('Creating new conversation', { request, response })
    const user = auth.getUserOrFail()
    const validateRequest = CreateConversationRequestSchema.safeParse(request.body())

    if (!validateRequest.success) {
      logger.warn('Invalid conversation create request', { request, response })
      return response.badRequest(validateRequest.error.message)
    }

    try {
      const result = await this.conversations.createInApp(user.id, validateRequest.data)
      logger.info('Successfully created new conversation', result)
      return response.ok(result)
    } catch (error) {
      logger.error('Unable to create new conversation', error)
      return response.internalServerError({ message: 'Unable to create new conversation' })
    }
  }

  async close({ logger, params, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.CHAT_MANAGE)
    logger.trace('Closing conversation', { params })
    const validateId = z.uuid().safeParse(params.id)

    if (!validateId.success) {
      logger.warn('Invalid conversation ID', { params, error: validateId.error })
      return response.badRequest(validateId.error)
    }

    try {
      const result = await this.conversations.close(validateId.data)
      logger.info('Successfully closed conversation', result)
      return response.ok(result)
    } catch (error) {
      logger.error('Unable to close conversation', error)
      return response.internalServerError({ message: 'Unable to close conversation' })
    }
  }

  async block({ logger, params, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.CHAT_MANAGE)
    logger.trace('Blocking conversation', { params })
    const validateId = z.uuid().safeParse(params.id)

    if (!validateId.success) {
      logger.warn('Invalid conversation ID', { params, error: validateId.error })
      return response.badRequest(validateId.error)
    }

    try {
      const result = await this.conversations.block(validateId.data)
      logger.info('Successfully blocked conversation', result)
      return response.ok(result)
    } catch (error) {
      logger.error('Unable to block conversation', error)
      return response.internalServerError({ message: 'Unable to block conversation' })
    }
  }

  async unblock({ logger, params, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.CHAT_MANAGE)
    logger.trace('Unblocking conversation', { params })
    const validateId = z.uuid().safeParse(params.id)

    if (!validateId.success) {
      logger.warn('Invalid conversation ID', { params, error: validateId.error })
      return response.badRequest(validateId.error)
    }

    try {
      const result = await this.conversations.unblock(validateId.data)
      logger.info('Successfully unblocked conversation', result)
      return response.ok(result)
    } catch (error) {
      logger.error('Unable to unblock conversation', error)
      return response.internalServerError({ message: 'Unable to unblock conversation' })
    }
  }

  async stream({ logger, params, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('customerOrAction', PermissionAction.CHAT_READ)
    logger.trace('Retrieving conversation stream', { params })
    const validateId = z.uuid().safeParse(params.id)

    if (!validateId.success) {
      logger.warn('Invalid conversation ID', { params, error: validateId.error })
      return response.badRequest(validateId.error)
    }

    try {
      const result = await this.conversations.getStream(validateId.data)
      logger.info('Successfully retrieved conversation stream info', result)
      return response.ok(result)
    } catch (error) {
      logger.error('Unable to retrieve conversation stream info', error)
      return response.internalServerError({
        message: 'Unable to retrieve conversation stream info',
      })
    }
  }

  async myActive({ logger, auth, response }: HttpContext) {
    logger.trace('Retrieving active conversation for authenticated customer')
    const user = auth.getUserOrFail()

    try {
      const result = await this.conversations.getMyActive(user.id)
      logger.info('Successfully retrieved active conversation for customer %s', user.id)
      return response.ok(result)
    } catch (error) {
      logger.error('Unable to retrieve active conversation', error)
      return response.internalServerError({ message: 'Unable to retrieve active conversation' })
    }
  }

  async pin({ logger, params, auth, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('customerOrAction', PermissionAction.CHAT_READ)
    logger.trace('Pinning conversation', { params })
    const user = auth.getUserOrFail()
    const validateId = z.uuid().safeParse(params.id)

    if (!validateId.success) {
      logger.warn('Invalid conversation ID', { params, error: validateId.error })
      return response.badRequest(validateId.error)
    }

    try {
      const result = await this.conversations.pin(user.id, validateId.data)
      logger.info('Successfully pinned conversation %s for user %s', validateId.data, user.id)
      return response.ok(result)
    } catch (error) {
      logger.error('Unable to pin conversation', error)
      return response.internalServerError({ message: 'Unable to pin conversation' })
    }
  }

  async unpin({ logger, params, auth, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('customerOrAction', PermissionAction.CHAT_READ)
    logger.trace('Unpinning conversation', { params })
    const user = auth.getUserOrFail()
    const validateId = z.uuid().safeParse(params.id)

    if (!validateId.success) {
      logger.warn('Invalid conversation ID', { params, error: validateId.error })
      return response.badRequest(validateId.error)
    }

    try {
      const result = await this.conversations.unpin(user.id, validateId.data)
      logger.info('Successfully unpinned conversation %s for user %s', validateId.data, user.id)
      return response.ok(result)
    } catch (error) {
      logger.error('Unable to unpin conversation', error)
      return response.internalServerError({ message: 'Unable to unpin conversation' })
    }
  }
}
