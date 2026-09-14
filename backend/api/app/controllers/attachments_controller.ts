import { type HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import { FilesService } from '#services/files_service'
import Message from '#models/message'
import { z } from 'zod'
import { FileResourceType, FileType } from '@pentacore/models'
import transmit from '@adonisjs/transmit/services/main'
import File from '#models/file'

@inject()
export default class AttachmentController {
  constructor(protected filesService: FilesService) {}

  async store({ logger, params, request, response, auth }: HttpContext) {
    logger.trace('Uploading attachment', { params })
    const validateMessageId = z.uuid().safeParse(params.message_id)

    if (!validateMessageId.success) {
      logger.warn('Invalid message ID', { params, error: validateMessageId.error })
      return response.badRequest(validateMessageId.error.message)
    }

    const messageId = validateMessageId.data

    try {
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

      const uploadedFile = await this.filesService.uploadMultipart(file, {
        resourceType: FileResourceType.MESSAGE,
        resourceId: messageId,
        fileType: FileType.ATTACHMENT,
        uploadedBy: auth.user?.id,
        folder: 'attachments',
      })

      const url = uploadedFile.url || (await this.filesService.getUrl(uploadedFile))

      const updatedMessage = await Message.query()
        .where('id', messageId)
        .preload('attachments')
        .firstOrFail()

      const attachmentsPayload = await Promise.all(
        (updatedMessage.attachments as File[]).map(async (a) => ({
          id: a.id,
          messageId: String(a.resourceId ?? messageId),
          url: a.url || (await this.filesService.getUrl(a)),
          name: a.originalFilename || a.key || 'attachment',
          originalFilename: a.originalFilename ?? null,
          fileType: a.fileType,
          mimeType: a.mimeType ?? null,
          size: a.size ?? null,
          uploadedAt: a.createdAt.toISO() ?? '',
        }))
      )

      transmit.broadcast(`conversations/${updatedMessage.conversationId}/messages`, {
        ...updatedMessage.toJSON(),
        attachments: attachmentsPayload,
      })

      logger.info('Successfully uploaded attachment', { attachmentId: uploadedFile.id })

      return response.ok({
        id: uploadedFile.id,
        messageId: String(uploadedFile.resourceId ?? messageId),
        url,
        name: uploadedFile.originalFilename || file.clientName,
        originalFilename: uploadedFile.originalFilename || file.clientName,
        fileType: uploadedFile.fileType,
        mimeType: uploadedFile.mimeType ?? null,
        size: uploadedFile.size ?? null,
        uploadedAt: uploadedFile.createdAt.toISO() ?? '',
      })
    } catch (error) {
      logger.error('Unable to upload attachment: %O', error)
      return response.internalServerError({ message: 'Unable to upload attachment' })
    }
  }
}
