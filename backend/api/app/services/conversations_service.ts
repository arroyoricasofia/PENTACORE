import {
  type FacebookInboundMessage,
  type ConversationsIndexRequest,
  type CreateConversationRequest,
} from '@pentacore/validators'
import {
  ConversationChannel,
  ConversationPriority,
  ConversationStatus,
  MessageDirection,
  type ConversationDto,
} from '@pentacore/models'
import logger from '@adonisjs/core/services/logger'
import Conversation from '#models/conversation'
import FacebookPage from '#models/facebook_page'
import { inject } from '@adonisjs/core'

import FacebookService from '#services/facebook_service'

@inject()
export default class ConversationsService {
  constructor(protected facebook: FacebookService) {}

  async list(request: ConversationsIndexRequest) {
    logger.info('Fetching conversations list', request)

    const query = Conversation.query()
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

    const paginated = await query.paginate(request.page, 20)

    logger.info('Successfully fetched %d conversations', paginated.total)

    // Manually serialize since paginate.toJSON() doesn't include custom non-column attributes properly mapped across relationships by default without custom serialize logic, but using toJSON on the instances will serialize the preloads.
    const json = paginated.toJSON()
    json.data = paginated.all().map((conv) => {
      const cJson = conv.toJSON()
      return {
        ...cJson,
        facebookPageName: conv.facebookPage?.name || null,
      }
    })

    return json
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
