import { inject } from '@adonisjs/core'
import { type HttpContext } from '@adonisjs/core/http'
import MessagesService from '#services/messages_service'
import { CreateMessageRequestSchema } from '@pentacore/validators'
import { z } from 'zod'
import UnifiedPolicy from '#policies/unified_policy'
import { PermissionAction } from '@pentacore/models'

@inject()
export default class MessageController {
  constructor(protected messages: MessagesService) {}

  async index({ logger, params, request, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('customerOrAction', PermissionAction.CHAT_READ)
    logger.trace('Retrieving messages index', { params, request })
    const validateConversationId = z.uuid().safeParse(params.conversation_id)

    const rawBefore = request.input('before', undefined)
    const validateBefore =
      rawBefore !== undefined
        ? z.uuid().safeParse(rawBefore)
        : { success: true as const, data: undefined }

    if (!validateConversationId.success) {
      logger.warn('Invalid conversation ID', { params, error: validateConversationId.error })
      return response.badRequest(validateConversationId.error)
    }

    if (!validateBefore.success) {
      logger.warn('Invalid before cursor', {
        rawBefore,
        error: (validateBefore as { error: unknown }).error,
      })
      return response.badRequest({ message: 'Invalid before cursor — must be a valid UUID' })
    }

    try {
      const result = await this.messages.list(validateConversationId.data, validateBefore.data)
      logger.info('Successfully retrieved messages', {
        count: result.messages.length,
        hasMore: result.hasMore,
      })
      return response.ok({ data: result })
    } catch (error) {
      logger.error('Unable to retrieve messages index', error)
      return response.internalServerError({ message: 'Unable to retrieve messages index' })
    }
  }

  async store({ logger, params, request, auth, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('customerOrAction', PermissionAction.CHAT_SEND)
    logger.trace('Creating new message', { params, request })
    const user = auth.getUserOrFail()

    const validateConversationId = z.uuid().safeParse(params.conversation_id)
    const validateBody = CreateMessageRequestSchema.safeParse({ body: request.input('body') })
    const files = request.files('attachments', {
      size: '5mb',
      extnames: ['jpg', 'jpeg', 'png', 'gif', 'webp', 'pdf', 'doc', 'docx'],
    })

    if (!validateConversationId.success) {
      logger.warn('Invalid conversation ID', { params, error: validateConversationId.error })
      return response.badRequest(validateConversationId.error)
    }

    if (!validateBody.success) {
      logger.warn('Invalid message create request', { request, error: validateBody.error })
      return response.badRequest(validateBody.error)
    }

    if (!validateBody.data.body && (!files || files.length === 0)) {
      const message = 'Message body or at least one attachment is required'
      logger.warn('Validation failed: %s', message)
      return response.badRequest({ message })
    }

    try {
      const result = await this.messages.create(
        validateConversationId.data,
        user,
        validateBody.data,
        files
      )
      logger.info('Successfully created new message')
      return response.ok(result)
    } catch (error) {
      if (error instanceof Error && error.message === 'CONVERSATION_BLOCKED') {
        logger.warn('Message rejected: conversation is blocked')
        return response.forbidden({ message: 'This conversation is blocked' })
      }
      logger.error('Unable to create new message', error)
      return response.internalServerError({ message: 'Unable to create new message' })
    }
  }

  async markAsRead({ logger, params, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('customerOrAction', PermissionAction.CHAT_READ)
    logger.trace('Marking messages as read', { params })
    const validateConversationId = z.uuid().safeParse(params.conversation_id)

    if (!validateConversationId.success) {
      logger.warn('Invalid conversation ID', { params, error: validateConversationId.error })
      return response.badRequest(validateConversationId.error)
    }

    try {
      const result = await this.messages.markAsRead(validateConversationId.data)
      logger.info('Successfully marked messages as read', result)
      return response.ok(result)
    } catch (error) {
      logger.error('Unable to mark messages as read', error)
      return response.internalServerError({ message: 'Unable to mark messages as read' })
    }
  }

  async getSenderName({ logger, params, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.CHAT_READ)
    logger.trace('Getting conversation name', { params })
    const validateMessageId = z.uuid().safeParse(params.message_id)

    if (!validateMessageId.success) {
      logger.warn('Invalid message ID', { params, error: validateMessageId.error })
      return response.badRequest(validateMessageId.error)
    }

    try {
      const result = await this.messages.getSenderName(validateMessageId.data)
      logger.info('Successfully retrieved sender name', result)
      return response.ok(result)
    } catch (error) {
      logger.error('Unable to retrieve sender name', error)
      return response.internalServerError({ message: 'Unable to retrieve sender name' })
    }
  }

  async typing({ logger, params, request, auth, response }: HttpContext) {
    logger.trace('Received typing event', { params })
    const user = auth.getUserOrFail()
    const validateConversationId = z.uuid().safeParse(params.conversation_id)
    const isTyping = request.input('isTyping') === true

    if (!validateConversationId.success) {
      return response.badRequest(validateConversationId.error)
    }

    try {
      await this.messages.broadcastTyping(validateConversationId.data, user, isTyping)
      return response.noContent()
    } catch (error) {
      logger.error('Unable to broadcast typing event', error)
      return response.internalServerError({ message: 'Unable to broadcast typing event' })
    }
  }
}
