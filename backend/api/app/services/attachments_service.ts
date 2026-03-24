import { type MultipartFile } from '@adonisjs/core/bodyparser'
import { type AttachmentDto } from '@pentacore/models'
import Attachment from '#models/attachment'
import drive from '@adonisjs/drive/services/main'
import logger from '@adonisjs/core/services/logger'
import { DateTime } from 'luxon'
import { randomUUID } from 'node:crypto'

export default class AttachmentsService {
  async upload(messageId: string, file: MultipartFile): Promise<AttachmentDto> {
    logger.info('Uploading attachment for message %s (file: %s)', messageId, file.clientName)

    const fileName = `chat/${messageId}/${randomUUID()}.${file.extname}`
    await file.moveToDisk(fileName, 'fs')

    const fileUrl = await drive.use('fs').getUrl(fileName)

    const attachment = await Attachment.create({
      messageId,
      url: fileUrl,
      uploadedAt: DateTime.now(),
    })

    logger.info('Attachment %s uploaded successfully for message %s', attachment.id, messageId)

    return {
      id: attachment.id,
      messageId: attachment.messageId,
      url: attachment.url,
      uploadedAt: attachment.uploadedAt?.toISO() ?? '',
    }
  }
}
