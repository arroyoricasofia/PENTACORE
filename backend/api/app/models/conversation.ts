import { ConversationSchema } from '#database/schema'
import { beforeCreate, belongsTo, hasMany } from '@adonisjs/lucid/orm'
import User from '#models/user'
import Message from '#models/message'
import type { BelongsTo, HasMany } from '@adonisjs/lucid/types/relations'
import { randomUUID } from 'node:crypto'

export default class Conversation extends ConversationSchema {
  static selfAssignPrimaryKey = true

  @beforeCreate()
  static assignUuid(conversation: Conversation) {
    conversation.id = randomUUID()
  }

  @belongsTo(() => User, {
    foreignKey: 'customerId',
  })
  declare customer: BelongsTo<typeof User>

  @hasMany(() => Message, {
    foreignKey: 'conversationId',
  })
  declare messages: HasMany<typeof Message>
}
