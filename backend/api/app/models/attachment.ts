import { AttachmentSchema } from '#database/schema'
import Message from '#models/message'
import { beforeCreate, belongsTo } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import { randomUUID } from 'node:crypto'

export default class Attachment extends AttachmentSchema {
  static selfAssignPrimaryKey = true

  @beforeCreate()
  static assignUuid(attachment: Attachment) {
    attachment.id = randomUUID()
  }

  @belongsTo(() => Message, {
    foreignKey: 'messageId',
  })
  declare message: BelongsTo<typeof Message>
}
