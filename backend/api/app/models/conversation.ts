import { ConversationSchema } from '#database/schema'
import {
  beforeCreate,
  afterSave,
  afterDelete,
  belongsTo,
  hasMany,
  column,
} from '@adonisjs/lucid/orm'
import User from '#models/user'
import Message from '#models/message'
import FacebookPage from '#models/facebook_page'
import PinnedConversation from '#models/pinned_conversation'
import type { BelongsTo, HasMany } from '@adonisjs/lucid/types/relations'
import { randomUUID } from 'node:crypto'
import { PortalBadgesService } from '#services/portal_badges_service'

export default class Conversation extends ConversationSchema {
  static selfAssignPrimaryKey = true

  @beforeCreate()
  static assignUuid(conversation: Conversation) {
    conversation.id = randomUUID()
  }

  @afterSave()
  @afterDelete()
  static async onConversationChange() {
    void PortalBadgesService.invalidate()
  }

  @column()
  declare externalSenderName: string | null

  @column()
  declare isBlocked: boolean

  @belongsTo(() => User, {
    foreignKey: 'customerId',
  })
  declare customer: BelongsTo<typeof User>

  @belongsTo(() => FacebookPage, {
    localKey: 'pageId',
    foreignKey: 'facebookPageId',
  })
  declare facebookPage: BelongsTo<typeof FacebookPage>

  @hasMany(() => Message, {
    foreignKey: 'conversationId',
  })
  declare messages: HasMany<typeof Message>

  @hasMany(() => PinnedConversation, {
    foreignKey: 'conversationId',
  })
  declare pinnedConversations: HasMany<typeof PinnedConversation>
}
