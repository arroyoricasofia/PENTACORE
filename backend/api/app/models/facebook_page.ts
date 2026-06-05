import { beforeCreate, column } from '@adonisjs/lucid/orm'
import encryption from '@adonisjs/core/services/encryption'
import { randomUUID } from 'node:crypto'
import { FacebookPageSchema } from '#database/schema'

export default class FacebookPage extends FacebookPageSchema {
  static selfAssignPrimaryKey = true

  @beforeCreate()
  static assignUuid(page: FacebookPage) {
    page.id = randomUUID()
  }

  @column({
    prepare: (value) => (value !== null && value !== undefined ? encryption.encrypt(value) : null),
    consume: (value) => {
      if (!value) return null
      try {
        const decrypted = encryption.decrypt<string>(value)
        return decrypted === null ? value : decrypted
      } catch {
        return value
      }
    },
  })
  declare accessToken: string
}
