import { MessageSchema } from '#database/schema'
import { beforeCreate, belongsTo, hasMany } from '@adonisjs/lucid/orm'
import User from '#models/user'
import type { BelongsTo, HasMany } from '@adonisjs/lucid/types/relations'
import Conversation from '#models/conversation'
import File from '#models/file'
import { randomUUID } from 'node:crypto'

export default class Message extends MessageSchema {
  static selfAssignPrimaryKey = true

  @beforeCreate()
  static assignUuid(message: Message) {
    message.id = randomUUID()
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
