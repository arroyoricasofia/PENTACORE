import {
  type ConversationsIndexRequest,
  type CreateConversationRequest,
  type FacebookInboundMessage,
} from '@pentacore/validators'
import {
  ConversationChannel,
  type ConversationDto,
  ConversationPriority,
  ConversationStatus,
  MessageDirection,
} from '@pentacore/models'
import logger from '@adonisjs/core/services/logger'
import Conversation from '#models/conversation'
import PinnedConversation from '#models/pinned_conversation'
import FacebookPage from '#models/facebook_page'
import { inject } from '@adonisjs/core'

import FacebookService from '#services/facebook_service'
import { FilesService } from '#services/files_service'

@inject()
export default class ConversationsService {
  constructor(
    protected facebook: FacebookService,
    protected filesService: FilesService
  ) {}

  async list(request: ConversationsIndexRequest, userId?: string) {
    logger.info('Fetching conversations list', request)

    const query = Conversation.query()
      .has('messages')
      .orderBy('updated_at', 'desc')
      .preload('customer')
      .preload('facebookPage')
      .withCount('messages', (q) => {
        q.where('is_read', false).where('direction', MessageDirection.INBOUND).as('unreadCount')
      })

    if (request.channel) {
      query.where('channel', request.channel)
    }

    if (request.status) {
      query.where('status', request.status)
    }

    if (request.unreadOnly) {
      query.whereHas('messages', (q) => {
        q.where('is_read', false).where('direction', MessageDirection.INBOUND)
      })
    }

    let pinnedIds: string[] = []
    if (userId) {
      const records = await PinnedConversation.query()
        .where('userId', userId)
        .select('conversationId')
      pinnedIds = records.map((r) => r.conversationId)
    }
    const pinnedSet = new Set(pinnedIds)

    if (request.pinnedOnly && userId) {
      query.whereIn('id', pinnedIds)
    }

    if (request.withLatestMessage) {
      // We cannot use .preload('messages') with .limit(1) safely in Lucid for multiple parents.
      // We will fetch them manually after pagination.
    }

    const paginated = await query.paginate(request.page, 20)

    logger.info('Successfully fetched %d conversations', paginated.total)

    const json = paginated.toJSON()

    // Fetch latest message per conversation safely to bypass N+1 limit bug across the relation
    const conversations = paginated.all()
    json.data = await Promise.all(
      conversations.map(async (conv) => {
        const cJson = conv.toJSON()

        let latestMessage = null
        if (request.withLatestMessage) {
          const msg = await conv
            .related('messages')
            .query()
            .preload('attachments')
            .orderBy('created_at', 'desc')
            .first()
          if (msg) {
            const msgJson = msg.toJSON()
            if (msg.attachments && msg.attachments.length > 0) {
              msgJson.attachments = await Promise.all(
                msg.attachments.map(async (a) => ({
                  ...a.toJSON(),
                  url: a.url || (await this.filesService.getUrl(a)),
                  name: a.originalFilename || a.key || 'attachment',
                  originalFilename: a.originalFilename ?? a.key ?? null,
                  fileType: a.fileType,
                  mimeType: a.mimeType ?? null,
                  size: a.size ?? null,
                }))
              )
            }
            latestMessage = msgJson
          }
        }

        return {
          ...cJson,
          latestMessage,
          facebookPageName: conv.facebookPage?.name || null,
          unreadCount: Number(conv.$extras.unreadCount || cJson.meta?.unreadCount || 0),
          isPinned: pinnedSet.has(conv.id),
        }
      })
    )

    return json
  }

  async pin(userId: string, conversationId: string) {
    logger.info('Pinning conversation %s for user %s', conversationId, userId)
    const conversation = await Conversation.find(conversationId)
    if (!conversation) {
      throw new Error('Conversation not found')
    }
    await PinnedConversation.firstOrCreate({
      userId,
      conversationId,
    })
    return { success: true, isPinned: true }
  }

  async unpin(userId: string, conversationId: string) {
    logger.info('Unpinning conversation %s for user %s', conversationId, userId)
    await PinnedConversation.query()
      .where('userId', userId)
      .where('conversationId', conversationId)
      .delete()
    return { success: true, isPinned: false }
  }

  async get(conversationId: string) {
    logger.info('Fetching conversation %s', conversationId)

    const conversation = await Conversation.query()
      .where('id', conversationId)
      .preload('customer')
      .preload('facebookPage')
      .withCount('messages', (q) => {
        q.where('is_read', false).where('direction', MessageDirection.INBOUND).as('unreadCount')
      })
      .firstOrFail()

    logger.info('Successfully fetched conversation %s', conversationId)
    const json = conversation.toJSON()
    return {
      ...json,
      facebookPageName: conversation.facebookPage?.name || null,
      unreadCount: Number(conversation.$extras.unreadCount || json.meta?.unreadCount || 0),
    }
  }

  async createInApp(senderId: string, request: CreateConversationRequest) {
    logger.info('Creating in-app conversation for sender %s', senderId)

    const conversation = await Conversation.create({
      channel: ConversationChannel.IN_APP,
      customerId: request.customerId,
      priority: request.priority ?? ConversationPriority.NORMAL,
      status: ConversationStatus.OPEN,
    })

    logger.info('Created in-app conversation %s', conversation.id)
    return conversation.toJSON()
  }

  async findOrCreateFromFacebook(messaging: FacebookInboundMessage): Promise<ConversationDto> {
    const senderId = messaging.sender.id
    const recipientId = messaging.recipient.id

    // Sort IDs to ensure consistency regardless of direction (sender_recipient vs recipient_sender)
    const ids = [senderId, recipientId].sort()
    const channelConversationId = ids.join('_')

    logger.info(
      'Finding or creating Facebook conversation for channel ID %s',
      channelConversationId
    )

    let conversation = await Conversation.query()
      .where('channel_conversation_id', channelConversationId)
      .first()

    if (!conversation) {
      // We need to know which of the two IDs is our Page ID
      // 1. Try recipientId first (typical for inbound)
      // 2. Try senderId (typical for echo/outbound)
      let pageId = recipientId
      let externalSenderId = senderId

      const isRecipientPage = await FacebookPage.query().where('pageId', recipientId).first()
      if (!isRecipientPage) {
        const isSenderPage = await FacebookPage.query().where('pageId', senderId).first()
        if (isSenderPage) {
          pageId = senderId
          externalSenderId = recipientId
        }
      }

      const profile = await this.facebook.getUserProfile(externalSenderId, pageId)
      const externalSenderName = profile ? `${profile.firstName} ${profile.lastName}`.trim() : null

      conversation = await Conversation.create({
        channel: ConversationChannel.FACEBOOK,
        externalSenderId,
        externalSenderName,
        facebookPageId: pageId,
        channelConversationId,
        priority: ConversationPriority.NORMAL,
        status: ConversationStatus.OPEN,
      })

      // Load the relation for serialization
      await conversation.load('facebookPage')

      logger.info(
        'Created new Facebook conversation %s with sender name %s',
        conversation.id,
        externalSenderName
      )
    } else {
      logger.info('Found existing Facebook conversation %s', conversation.id)
      await conversation.load('facebookPage')
    }

    return {
      id: conversation.id,
      channel: conversation.channel as ConversationChannel,
      customerId: conversation.customerId,
      externalSenderId: conversation.externalSenderId,
      externalSenderName: conversation.externalSenderName,
      facebookPageId: conversation.facebookPageId,
      facebookPageName: conversation.facebookPage?.name || null,
      channelConversationId: conversation.channelConversationId,
      priority: conversation.priority ?? ConversationPriority.NORMAL,
      status: (conversation.status as ConversationStatus) ?? ConversationStatus.OPEN,
      isBlocked: conversation.isBlocked ?? false,
      unreadCount: 0,
      createdAt: conversation.createdAt?.toISO() ?? '',
      updatedAt: conversation.updatedAt?.toISO() ?? '',
    }
  }

  async close(conversationId: string) {
    logger.info('Closing conversation %s', conversationId)

    const conversation = await Conversation.findOrFail(conversationId)
    conversation.status = ConversationStatus.CLOSED
    await conversation.save()

    logger.info('Successfully closed conversation %s', conversationId)
    return conversation.toJSON()
  }

  async block(conversationId: string) {
    logger.info('Blocking conversation %s', conversationId)

    const conversation = await Conversation.findOrFail(conversationId)
    conversation.isBlocked = true
    await conversation.save()

    logger.info('Successfully blocked conversation %s', conversationId)
    return conversation.toJSON()
  }

  async unblock(conversationId: string) {
    logger.info('Unblocking conversation %s', conversationId)

    const conversation = await Conversation.findOrFail(conversationId)
    conversation.isBlocked = false
    await conversation.save()

    logger.info('Successfully unblocked conversation %s', conversationId)
    return conversation.toJSON()
  }

  async getStream(conversationId: string) {
    logger.info('Requesting stream info for conversation %s', conversationId)

    // Verify the conversation exists
    await Conversation.findOrFail(conversationId)

    // Return the Transmit channel name for SSE subscription
    return {
      channel: `conversations/${conversationId}/messages`,
    }
  }

  async getMyActive(customerId: string) {
    logger.info('Fetching active conversation for customer %s', customerId)

    // Check if any existing conversation for this customer is blocked
    const blockedConversation = await Conversation.query()
      .where('customer_id', customerId)
      .where('channel', ConversationChannel.IN_APP)
      .where('is_blocked', true)
      .first()

    if (blockedConversation) {
      logger.info('Customer %s is blocked from in-app conversations', customerId)
      return { blocked: true }
    }

    let conversation = await Conversation.query()
      .where('customer_id', customerId)
      .where('channel', ConversationChannel.IN_APP)
      .where('status', ConversationStatus.OPEN)
      .preload('customer')
      .withCount('messages', (q) => {
        q.where('is_read', false).where('direction', MessageDirection.INBOUND).as('unreadCount')
      })
      .orderBy('updated_at', 'desc')
      .first()

    if (!conversation) {
      logger.info('No active conversation found for customer %s, creating one', customerId)
      conversation = await Conversation.create({
        channel: ConversationChannel.IN_APP,
        customerId,
        priority: ConversationPriority.NORMAL,
        status: ConversationStatus.OPEN,
      })
      // Re-fetch with preloads for consistent serialization
      conversation = await Conversation.query()
        .where('id', conversation.id)
        .preload('customer')
        .withCount('messages', (q) => {
          q.where('is_read', false).where('direction', MessageDirection.INBOUND).as('unreadCount')
        })
        .firstOrFail()
    }

    logger.info('Returning active conversation %s for customer %s', conversation.id, customerId)
    return conversation.toJSON()
  }
}
