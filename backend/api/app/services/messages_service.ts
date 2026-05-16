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
import env from '#start/env'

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

    const readReceiptPayload = {
      type: 'read_receipt',
      conversationId,
      readAt: DateTime.now().toISO(),
    }

    transmit.broadcast(`conversations/${conversationId}/messages`, readReceiptPayload)
    transmit.broadcast('admin/conversations/events', readReceiptPayload)

    return { conversationId, markedCount: updated[0] }
  }

  async list(conversationId: string, before?: string) {
    logger.info(
      'Fetching messages for conversation %s (cursor before: %s)',
      conversationId,
      before ?? 'none'
    )

    const query = Message.query()
      .where('conversation_id', conversationId)
      .preload('sender')
      .preload('attachments')
      .orderBy('created_at', 'desc')
      .limit(50 + 1)

    if (before) {
      const cursorMessage = await Message.query()
        .where('id', before)
        .where('conversation_id', conversationId)
        .select('created_at')
        .first()

      if (cursorMessage) {
        query.where('created_at', '<', cursorMessage.createdAt.toSQL()!)
      }
    }

    const rows = await query

    const hasMore = rows.length > 50
    const messages = rows.slice(0, 50)

    messages.reverse()

    logger.info(
      'Fetched %d messages for conversation %s (hasMore: %s)',
      messages.length,
      conversationId,
      hasMore
    )

    return {
      messages: messages.map((m) => m.toJSON()),
      hasMore,
    }
  }

  async create(
    conversationId: string,
    sender: User,
    request: CreateMessageRequest,
    files?: MultipartFile[]
  ) {
    const conversation = await Conversation.find(conversationId)
    if (conversation?.isBlocked) {
      logger.warn('Message rejected: conversation %s is blocked', conversationId)
      throw new Error('CONVERSATION_BLOCKED')
    }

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

    if (conversation) {
      conversation.updatedAt = DateTime.now()
      await conversation.save()
    }

    logger.info('Created message %s in conversation %s', message.id, conversationId)

    const payload = {
      ...message.toJSON(),
      attachments: uploadedAttachments,
    }

    transmit.broadcast(`conversations/${conversationId}/messages`, payload)
    transmit.broadcast('admin/conversations/events', payload)

    // If this is a Facebook conversation and the sender is an employee, push to Facebook
    if (direction === MessageDirection.OUTBOUND) {
      const conv = await Conversation.find(conversationId)
      if (conv && conv.channel === ConversationChannel.FACEBOOK) {
        const recipientId = conv.externalSenderId
        const pageId = conv.facebookPageId
        if (recipientId && pageId) {
          logger.info('Forwarding outbound message to Facebook for conversation %s', conversationId)
          try {
            // Send text message if present
            if (request.body) {
              const fbRes = await this.facebook.sendMessage(recipientId, pageId, request.body)
              if (fbRes && fbRes.message_id) {
                const msg = await Message.find(message.id)
                if (msg) {
                  msg.channelMessageId = fbRes.message_id
                  await msg.save()
                  logger.info(
                    'Stored Facebook message ID %s for message %s',
                    fbRes.message_id,
                    message.id
                  )
                }
              }
            }

            // Send each attachment separately (Facebook API sends one at a time)
            for (const att of uploadedAttachments) {
              const type = this.resolveFacebookAttachmentType(att.url)
              // Facebook requires an absolute URL
              const baseUrl = env.get('APP_URL')
              const absoluteUrl = att.url.startsWith('http')
                ? att.url
                : `${baseUrl.endsWith('/') ? baseUrl.slice(0, -1) : baseUrl}${att.url.startsWith('/') ? '' : '/'}${att.url}`

              const fbRes = await this.facebook.sendAttachment(
                recipientId,
                pageId,
                type,
                absoluteUrl
              )
              // Note: We can only store one channelMessageId per Message record.
              // For multiple attachments, only the last one will be stored as the primary deduplicator.
              if (fbRes && fbRes.message_id) {
                const msg = await Message.find(message.id)
                if (msg) {
                  msg.channelMessageId = fbRes.message_id
                  await msg.save()
                }
              }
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

    // Check if conversation is blocked — silently drop the message
    const conv = await Conversation.find(conversationId)
    if (conv?.isBlocked) {
      logger.info('Dropping inbound Facebook message: conversation %s is blocked', conversationId)
      return {
        id: '',
        conversationId,
        senderId: null,
        externalSenderId: messaging.sender.id,
        direction: MessageDirection.INBOUND,
        channelMessageId: messaging.message?.mid ?? null,
        body: messaging.message?.text ?? null,
        isRead: false,
        readAt: null,
        createdAt: '',
        attachments: [],
      } as MessageDto
    }

    const fbMessage = messaging.message
    if (!fbMessage) {
      logger.warn(
        'No message content in Facebook messaging payload for conversation %s',
        conversationId
      )
      throw new Error('No message content in Facebook messaging payload')
    }

    // Deduplication check: Has this message already been processed or sent (echo)?
    const existingMessage = await Message.query()
      .where('channel_message_id', fbMessage.mid)
      .preload('attachments')
      .first()

    if (existingMessage) {
      logger.info('Facebook message %s already exists, skipping creation', fbMessage.mid)
      return {
        id: existingMessage.id,
        conversationId: existingMessage.conversationId,
        senderId: existingMessage.senderId,
        externalSenderId: existingMessage.externalSenderId,
        direction: existingMessage.direction as MessageDirection,
        channelMessageId: existingMessage.channelMessageId,
        body: existingMessage.body,
        isRead: existingMessage.isRead,
        readAt: existingMessage.readAt?.toISO() ?? null,
        createdAt: existingMessage.createdAt?.toISO() ?? '',
        attachments: existingMessage.attachments.map((a) => ({
          id: a.id,
          messageId: a.messageId,
          url: a.url,
          uploadedAt: a.uploadedAt?.toISO() ?? '',
        })),
      }
    }

    const message = await Message.create({
      conversationId,
      externalSenderId: messaging.sender.id,
      direction: MessageDirection.INBOUND,
      channelMessageId: fbMessage.mid,
      body: fbMessage.text ?? null,
    })

    if (conv) {
      conv.updatedAt = DateTime.now()
      await conv.save()
    }

    logger.info('Created Facebook message %s (mid: %s)', message.id, fbMessage.mid)

    const attachments: Attachment[] = []
    if (fbMessage.attachments) {
      for (const att of fbMessage.attachments) {
        if (att.payload.url) {
          const attachment = await Attachment.create({
            messageId: message.id,
            url: att.payload.url,
            uploadedAt: DateTime.now(),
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
    transmit.broadcast('admin/conversations/events', payload)

    return payload
  }

  private resolveFacebookAttachmentType(url: string): string {
    const cleanUrl = url.split('?')[0]
    const ext = cleanUrl.split('.').pop()?.toLowerCase() ?? ''
    const imageExts = ['jpg', 'jpeg', 'png', 'gif', 'webp']
    const videoExts = ['mp4', 'mov', 'avi']
    const audioExts = ['mp3', 'wav', 'ogg']

    if (imageExts.includes(ext)) return 'image'
    if (videoExts.includes(ext)) return 'video'
    if (audioExts.includes(ext)) return 'audio'
    return 'file'
  }
}
