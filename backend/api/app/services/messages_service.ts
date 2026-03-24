import { type CreateMessageRequest, type FacebookInboundMessage } from '@pentacore/validators'
import {
  ConversationChannel,
  MessageDirection,
  UserType,
  type AttachmentDto,
  type MessageDto,
} from '@pentacore/models'
import logger from '@adonisjs/core/services/logger'
import Message from '#models/message'
import Attachment from '#models/attachment'
import Conversation from '#models/conversation'
import AttachmentsService from '#services/attachments_service'
import FacebookService from '#services/facebook_service'
import { inject } from '@adonisjs/core'
import { type MultipartFile } from '@adonisjs/core/bodyparser'
import transmit from '@adonisjs/transmit/services/main'
import User from '#models/user'
import { DateTime } from 'luxon'

@inject()
export default class MessagesService {
  constructor(
    protected attachments: AttachmentsService,
    protected facebook: FacebookService
  ) {}

  async markAsRead(conversationId: string) {
    logger.info('Marking messages as read in conversation %s', conversationId)

    const updated = await Message.query()
      .where('conversationId', conversationId)
      .where('direction', MessageDirection.INBOUND)
      .where('isRead', false)
      .update({ isRead: true, readAt: DateTime.now().toSQL() })

    logger.info('Marked %d messages as read in conversation %s', updated[0], conversationId)

    transmit.broadcast(`conversations/${conversationId}/messages`, {
      type: 'read_receipt',
      conversationId,
      readAt: DateTime.now().toISO(),
    })

    return { conversationId, markedCount: updated[0] }
  }

  async list(conversationId: string, page: number) {
    logger.info('Fetching messages for conversation %s, page %d', conversationId, page)

    const query = Message.query()
      .where('conversation_id', conversationId)
      .preload('sender')
      .orderBy('created_at', 'asc')

    const paginated = await query.paginate(page, 50)

    logger.info(
      'Successfully fetched %d messages for conversation %s',
      paginated.total,
      conversationId
    )
    return paginated.toJSON()
  }

  async create(
    conversationId: string,
    sender: User,
    request: CreateMessageRequest,
    files?: MultipartFile[]
  ) {
    const direction =
      sender.userType === UserType.CUSTOMER ? MessageDirection.INBOUND : MessageDirection.OUTBOUND

    logger.info(
      'Creating %s message in conversation %s by %s %s',
      direction,
      conversationId,
      sender.userType,
      sender.id
    )

    const message = await Message.create({
      conversationId,
      senderId: sender.id,
      direction,
      body: request.body,
    })

    const uploadedAttachments: AttachmentDto[] = []

    if (files && files.length > 0) {
      for (const file of files) {
        const attachment = await this.attachments.upload(message.id, file)
        uploadedAttachments.push(attachment)
      }
      logger.info('Uploaded %d attachments for message %s', uploadedAttachments.length, message.id)
    }

    logger.info('Created message %s in conversation %s', message.id, conversationId)

    const payload = {
      ...message.toJSON(),
      attachments: uploadedAttachments,
    }

    transmit.broadcast(`conversations/${conversationId}/messages`, payload)

    // If this is a Facebook conversation and the sender is an employee, push to Facebook
    if (direction === MessageDirection.OUTBOUND) {
      const conversation = await Conversation.find(conversationId)
      if (conversation && conversation.channel === ConversationChannel.FACEBOOK) {
        const recipientId = conversation.externalSenderId
        const pageId = conversation.facebookPageId
        if (recipientId && pageId) {
          logger.info('Forwarding outbound message to Facebook for conversation %s', conversationId)
          try {
            // Send text message if present
            if (request.body) {
              await this.facebook.sendMessage(recipientId, pageId, request.body)
            }

            // Send each attachment separately (Facebook API sends one at a time)
            for (const att of uploadedAttachments) {
              const type = this.resolveFacebookAttachmentType(att.url)
              await this.facebook.sendAttachment(recipientId, pageId, type, att.url)
            }
          } catch (error) {
            logger.error('Failed to forward message to Facebook: %j', error)
          }
        }
      }
    }

    return payload
  }

  async createFromFacebook(
    conversationId: string,
    messaging: FacebookInboundMessage
  ): Promise<MessageDto> {
    logger.info('Creating Facebook message in conversation %s', conversationId)

    const fbMessage = messaging.message
    if (!fbMessage) {
      logger.warn(
        'No message content in Facebook messaging payload for conversation %s',
        conversationId
      )
      throw new Error('No message content in Facebook messaging payload')
    }

    const message = await Message.create({
      conversationId,
      externalSenderId: messaging.sender.id,
      direction: MessageDirection.INBOUND,
      channelMessageId: fbMessage.mid,
      body: fbMessage.text ?? null,
    })

    logger.info('Created Facebook message %s (mid: %s)', message.id, fbMessage.mid)

    const attachments: Attachment[] = []
    if (fbMessage.attachments) {
      for (const att of fbMessage.attachments) {
        if (att.payload.url) {
          const attachment = await Attachment.create({
            messageId: message.id,
            url: att.payload.url,
          })
          attachments.push(attachment)
          logger.info('Created attachment %s for message %s', attachment.id, message.id)
        }
      }
    }

    const payload: MessageDto = {
      id: message.id,
      conversationId: message.conversationId,
      senderId: message.senderId,
      externalSenderId: message.externalSenderId,
      direction: message.direction as MessageDirection,
      channelMessageId: message.channelMessageId,
      body: message.body,
      isRead: false,
      readAt: null,
      createdAt: message.createdAt?.toISO() ?? '',
      attachments: attachments.map((a) => ({
        id: a.id,
        messageId: a.messageId,
        url: a.url,
        uploadedAt: a.uploadedAt?.toISO() ?? '',
      })),
    }

    transmit.broadcast(`conversations/${conversationId}/messages`, payload)

    return payload
  }

  private resolveFacebookAttachmentType(url: string): string {
    const ext = url.split('.').pop()?.toLowerCase() ?? ''
    const imageExts = ['jpg', 'jpeg', 'png', 'gif', 'webp']
    const videoExts = ['mp4', 'mov', 'avi']
    const audioExts = ['mp3', 'wav', 'ogg']

    if (imageExts.includes(ext)) return 'image'
    if (videoExts.includes(ext)) return 'video'
    if (audioExts.includes(ext)) return 'audio'
    return 'file'
  }
}
