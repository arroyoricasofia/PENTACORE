import { AttachmentDto } from './attachment.dto.js'
import { MessageDirection } from '../../enums/message_direction.js'

export interface MessageDto {
    id: string
    conversationId: string
    senderId: string | null
    externalSenderId: string | null
    direction: MessageDirection
    channelMessageId: string | null
    body: string | null
    isRead: boolean
    readAt: string | null
    createdAt: string
    attachments: AttachmentDto[]
    [key: string]: any
}