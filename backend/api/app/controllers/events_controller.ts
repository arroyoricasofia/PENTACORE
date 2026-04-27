import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import UnifiedPolicy from '#policies/unified_policy'
import {
  CreateEventRequestSchema,
  PageRequestSchema,
  UpdateEventRequestSchema,
} from '@pentacore/validators'
import { PermissionAction, PromotionStatus } from '@pentacore/models'
import { EventsService } from '#services/events_service'

@inject()
export default class EventsController {
  constructor(protected events: EventsService) {}

  async index({ request, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.EVENT_READ)
    const validateRequest = PageRequestSchema.safeParse(request.qs())
    if (!validateRequest.success) return response.badRequest(validateRequest.error.message)

    const events = await this.events.getEvents(validateRequest.data)
    return response.ok(events)
  }

  async getByStatus({ request, params, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.EVENT_READ)
    const validateRequest = PageRequestSchema.safeParse(request.qs())
    if (!validateRequest.success) return response.badRequest(validateRequest.error.message)

    const status = params.status.toLowerCase() as PromotionStatus
    const events = await this.events.getEvents(validateRequest.data, status)
    return response.ok(events)
  }

  async show({ params, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.EVENT_READ)
    const event = await this.events.getEvent(params.id)
    return response.ok(event)
  }

  async store({ request, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.EVENT_MANAGE)
    const validateRequest = CreateEventRequestSchema.safeParse(request.body())
    if (!validateRequest.success) return response.badRequest(validateRequest.error.message)

    const event = await this.events.createEvent(validateRequest.data)
    return response.created(event)
  }

  async update({ params, request, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.EVENT_MANAGE)
    const validateRequest = UpdateEventRequestSchema.safeParse(request.body())
    if (!validateRequest.success) return response.badRequest(validateRequest.error.message)

    const event = await this.events.updateEvent(params.id, validateRequest.data)
    return response.ok(event)
  }

  async destroy({ params, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.EVENT_MANAGE)
    await this.events.deleteEvent(params.id)
    return response.noContent()
  }

  async toggleStatus({ params, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.EVENT_MANAGE)
    const event = await this.events.toggleStatus(params.id)
    return response.ok(event)
  }
}
