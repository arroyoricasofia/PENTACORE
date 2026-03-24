import { type HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import AttachmentsService from '#services/attachments_service'
import Message from '#models/message'
import transmit from '@adonisjs/transmit/services/main'
import Attachment from '#models/attachment'
import logger from '@adonisjs/core/services/logger'
import { z } from 'zod'

@inject()
export default class AttachmentController {
  constructor(protected attachments: AttachmentsService) {}

  async store({ params, request, response }: HttpContext) {
    logger.info('Uploading attachment', { params })
    const validateMessageId = z.uuid().safeParse(params.message_id)

    if (!validateMessageId.success) {
      logger.error('Invalid message ID', { params, error: validateMessageId.error })
      return response.badRequest(validateMessageId.error)
    }

    const messageId = validateMessageId.data

    try {
      // Just check if message exists first
      const exists = await Message.query().where('id', messageId).first()
      if (!exists) {
        logger.warn('Message not found for attachment upload', { messageId })
        return response.notFound({ message: 'Message not found' })
      }

      const file = request.file('attachment', {
        size: '5mb',
        extnames: ['jpg', 'jpeg', 'png', 'gif', 'webp', 'pdf', 'doc', 'docx'],
      })

      if (!file) {
        logger.error('No attachment file provided')
        return response.badRequest({ message: 'No attachment file provided' })
      }

      const attachmentDto = await this.attachments.upload(messageId, file)

      // Broadcast the updated message with all attachments
      const updatedMessage = await Message.query()
        .where('id', messageId)
        .preload('attachments')
        .firstOrFail()

      transmit.broadcast(`conversations/${updatedMessage.conversationId}/messages`, {
        ...updatedMessage.toJSON(),
        attachments: (updatedMessage.attachments as Attachment[]).map((a) => a.toJSON()),
      })

      logger.info('Successfully uploaded attachment', { attachmentId: attachmentDto.id })
      return response.ok(attachmentDto)
    } catch (error) {
      logger.error('Unable to upload attachment', error)
      return response.internalServerError({ message: 'Unable to upload attachment' })
    }
  }
}
