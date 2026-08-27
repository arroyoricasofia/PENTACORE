import { MessageSchema } from '#database/schema'
import { beforeCreate, afterSave, afterDelete, belongsTo, hasMany } from '@adonisjs/lucid/orm'
import User from '#models/user'
import type { BelongsTo, HasMany } from '@adonisjs/lucid/types/relations'
import Conversation from '#models/conversation'
import File from '#models/file'
import { randomUUID } from 'node:crypto'
import { PortalBadgesService } from '#services/portal_badges_service'

export default class Message extends MessageSchema {
  static selfAssignPrimaryKey = true

  @beforeCreate()
  static assignUuid(message: Message) {
    message.id = randomUUID()
  }

  @afterSave()
  @afterDelete()
  static async onMessageChange() {
    void PortalBadgesService.invalidate()
  }

  @belongsTo(() => Conversation, {
    foreignKey: 'conversationId',
  })
  declare conversation: BelongsTo<typeof Conversation>

  @belongsTo(() => User, {
    foreignKey: 'senderId',
  })
  declare sender: BelongsTo<typeof User>

  @hasMany(() => File, {
    foreignKey: 'resourceId',
    onQuery: (query) => query.where('resourceType', 'message'),
  })
  declare attachments: HasMany<typeof File>
}
