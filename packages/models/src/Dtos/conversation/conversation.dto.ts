import { ConversationChannel } from '../../enums/conversation_channel.js'
import { ConversationStatus } from '../../enums/conversation_status.js'

import { MessageDto } from './message.dto.js'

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
    isBlocked: boolean
    isPinned?: boolean
    unreadCount: number
    customer?: Record<string, any>
    latestMessage?: MessageDto | null
    createdAt: string
    updatedAt: string
}
