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
import { inject } from '@adonisjs/core'

@inject()
export default class ConversationsService {
  async list(request: ConversationsIndexRequest) {
    logger.info('Fetching conversations list', request)

    const query = Conversation.query()
      .orderBy('updated_at', 'desc')
      .preload('customer')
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
    return paginated.toJSON()
  }

  async get(conversationId: string) {
    logger.info('Fetching conversation %s', conversationId)

    const conversation = await Conversation.query()
      .where('id', conversationId)
      .preload('customer')
      .withCount('messages', (q) => {
        q.where('is_read', false).where('direction', MessageDirection.INBOUND).as('unreadCount')
      })
      .firstOrFail()

    logger.info('Successfully fetched conversation %s', conversationId)
    return conversation.toJSON()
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
    const channelConversationId = `${senderId}_${recipientId}`

    logger.info(
      'Finding or creating Facebook conversation for channel ID %s',
      channelConversationId
    )

    let conversation = await Conversation.query()
      .where('channel_conversation_id', channelConversationId)
      .first()

    if (!conversation) {
      conversation = await Conversation.create({
        channel: ConversationChannel.FACEBOOK,
        externalSenderId: senderId,
        facebookPageId: recipientId,
        channelConversationId,
        priority: ConversationPriority.NORMAL,
        status: ConversationStatus.OPEN,
      })
      logger.info('Created new Facebook conversation %s', conversation.id)
    } else {
      logger.info('Found existing Facebook conversation %s', conversation.id)
    }

    return {
      id: conversation.id,
      channel: conversation.channel as ConversationChannel,
      customerId: conversation.customerId,
      externalSenderId: conversation.externalSenderId,
      facebookPageId: conversation.facebookPageId,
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
}
