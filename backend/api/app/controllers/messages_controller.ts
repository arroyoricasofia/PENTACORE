import { inject } from '@adonisjs/core'
import { type HttpContext } from '@adonisjs/core/http'
import MessagesService from '#services/messages_service'
import { CreateMessageRequestSchema } from '@pentacore/validators'
import logger from '@adonisjs/core/services/logger'
import { z } from 'zod'

@inject()
export default class MessageController {
  constructor(protected messages: MessagesService) {}

  async index({ params, request, response }: HttpContext) {
    logger.info('Retrieving messages index', { params, request })
    const validateConversationId = z.uuid().safeParse(params.conversation_id)
    const validatePage = z.coerce.number().int().positive().safeParse(request.input('page', 1))

    if (!validateConversationId.success) {
      logger.error('Invalid conversation ID', { params, error: validateConversationId.error })
      return response.badRequest(validateConversationId.error)
    }

    if (!validatePage.success) {
      logger.error('Invalid page number', { request, error: validatePage.error })
      return response.badRequest(validatePage.error)
    }

    try {
      const result = await this.messages.list(validateConversationId.data, validatePage.data)
      logger.info('Successfully retrieved messages index', { total: result.meta.total })
      return response.ok({ data: result })
    } catch (error) {
      logger.error('Unable to retrieve messages index', error)
      return response.internalServerError({ message: 'Unable to retrieve messages index' })
    }
  }

  async store({ params, request, auth, response }: HttpContext) {
    logger.info('Creating new message', { params, request })
    const user = await auth.getUserOrFail()

    const validateConversationId = z.uuid().safeParse(params.conversation_id)
    const validateBody = CreateMessageRequestSchema.safeParse({ body: request.input('body') })
    const files = request.files('attachments', {
      size: '5mb',
      extnames: ['jpg', 'jpeg', 'png', 'gif', 'webp', 'pdf', 'doc', 'docx'],
    })

    if (!validateConversationId.success) {
      logger.error('Invalid conversation ID', { params, error: validateConversationId.error })
      return response.badRequest(validateConversationId.error)
    }

    if (!validateBody.success) {
      logger.error('Invalid message create request', { request, error: validateBody.error })
      return response.badRequest(validateBody.error)
    }

    if (!validateBody.data.body && (!files || files.length === 0)) {
      const message = 'Message body or at least one attachment is required'
      logger.error('Validation failed: %s', message)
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

  async markAsRead({ params, response }: HttpContext) {
    logger.info('Marking messages as read', { params })
    const validateConversationId = z.uuid().safeParse(params.conversation_id)

    if (!validateConversationId.success) {
      logger.error('Invalid conversation ID', { params, error: validateConversationId.error })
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
}
