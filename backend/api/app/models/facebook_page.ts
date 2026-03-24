import { beforeCreate } from '@adonisjs/lucid/orm'
import { randomUUID } from 'node:crypto'
import { FacebookPageSchema } from '#database/schema'

export default class FacebookPage extends FacebookPageSchema {
  static selfAssignPrimaryKey = true

  @beforeCreate()
  static assignUuid(page: FacebookPage) {
    page.id = randomUUID()
  }
}
