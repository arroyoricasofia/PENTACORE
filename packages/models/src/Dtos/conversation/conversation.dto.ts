import { ConversationChannel } from '../../enums/conversation_channel.js'
import { ConversationStatus } from '../../enums/conversation_status.js'

export interface ConversationDto {
    id: string
    channel: ConversationChannel
    customerId: string | null
    externalSenderId: string | null
    externalSenderName: string | null
    facebookPageId: string | null
    facebookPageName?: string | null
    channelConversationId: string | null
    priority: string
    status: ConversationStatus
    unreadCount: number
    createdAt: string
    updatedAt: string
}
