import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import { EventsService } from '#services/events_service'
import { CreateEventRequestSchema, UpdateEventRequestSchema, PageRequestSchema } from '@pentacore/validators'
import { PromotionStatus } from '@pentacore/models'
import logger from '@adonisjs/core/services/logger'

@inject()
export default class EventsController {
  constructor(protected events: EventsService) {}

  async index({ request, response }: HttpContext) {
    const validateRequest = PageRequestSchema.safeParse(request.qs())
    if (!validateRequest.success) return response.badRequest(validateRequest.error.message)

    const events = await this.events.getEvents(validateRequest.data)
    return response.ok(events)
  }

  async getByStatus({ request, params, response }: HttpContext) {
    const validateRequest = PageRequestSchema.safeParse(request.qs())
    if (!validateRequest.success) return response.badRequest(validateRequest.error.message)

    const status = params.status.toLowerCase() as PromotionStatus
    const events = await this.events.getEvents(validateRequest.data, status)
    return response.ok(events)
  }

  async show({ params, response }: HttpContext) {
    const event = await this.events.getEvent(params.id)
    return response.ok(event)
  }

  async store({ request, response }: HttpContext) {
    const validateRequest = CreateEventRequestSchema.safeParse(request.body())
    if (!validateRequest.success) return response.badRequest(validateRequest.error.message)

    const event = await this.events.createEvent(validateRequest.data)
    return response.created(event)
  }

  async update({ params, request, response }: HttpContext) {
    const validateRequest = UpdateEventRequestSchema.safeParse(request.body())
    if (!validateRequest.success) return response.badRequest(validateRequest.error.message)

    const event = await this.events.updateEvent(params.id, validateRequest.data)
    return response.ok(event)
  }

  async destroy({ params, response }: HttpContext) {
    await this.events.deleteEvent(params.id)
    return response.noContent()
  }

  async toggleStatus({ params, response }: HttpContext) {
    const event = await this.events.toggleStatus(params.id)
    return response.ok(event)
  }
}
