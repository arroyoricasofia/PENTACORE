import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import { NotificationsService } from '#services/notifications_service'

@inject()
export default class NotificationsController {
  constructor(protected notifications: NotificationsService) {}
  async index({}: HttpContext) {}

  async store({}: HttpContext) {}

  async show({}: HttpContext) {}

  async destroy({}: HttpContext) {}
}
