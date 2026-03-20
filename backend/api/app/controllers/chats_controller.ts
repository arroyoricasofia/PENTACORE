import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import { ChatsService } from '#services/chats_service'

@inject()
export default class ChatsController {
  constructor(protected chats: ChatsService) {}

  async index({}: HttpContext) {}

  async store({}: HttpContext) {}

  async show({}: HttpContext) {}

  async update({}: HttpContext) {}

  async destroy({}: HttpContext) {}
}
