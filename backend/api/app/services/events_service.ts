import logger from '@adonisjs/core/services/logger'
import Event from '#models/event'
import { DateTime } from 'luxon'
import type { CreateEventRequest, UpdateEventRequest, PageRequest } from '@pentacore/validators'
import { PromotionStatus } from '@pentacore/models'
import AuditService from '#services/audit_service'
import type User from '#models/user'
import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'

@inject()
export class EventsService {
  constructor(protected audit: AuditService) {}
  async getEvents(request: PageRequest, status?: PromotionStatus) {
    logger.info('Fetching events', { request, status })

    const query = Event.query().orderBy('createdAt', 'desc')

    if (status) {
      query.where('status', status)
    }

    if (request.query) {
      query.whereILike('name', `%${request.query}%`)
    }

    const events = await query.paginate(request.page, request.pageSize)
    logger.info('Events fetched successfully', { count: events.total })
    return events
  }

  async getEvent(id: string) {
    logger.info('Retrieving event', { id })
    const event = await Event.query().where('id', id).preload('coupons').firstOrFail()
    return event
  }

  async createEvent(request: CreateEventRequest, actor?: User, ctx?: HttpContext) {
    logger.info('Creating event', { name: request.name })

    const event = await Event.create({
      name: request.name,
      promotionStart: DateTime.fromJSDate(request.promotionStart),
      promotionEnd: DateTime.fromJSDate(request.promotionEnd),
      eventStart: DateTime.fromJSDate(request.eventStart),
      eventEnd: DateTime.fromJSDate(request.eventEnd),
      status: request.status,
      bannerUrls: request.bannerUrls,
    })

    if (request.couponIds && request.couponIds.length > 0) {
      await event.related('coupons').attach(request.couponIds)
    }

    await event.load('coupons')
    logger.info('Event created successfully', { id: event.id })

    if (actor) {
      await this.audit.log(actor, {
        event: 'marketing.event_created',
        auditableType: 'Event',
        auditableId: event.id.toString(),
        newValues: event.toJSON(),
        ctx,
      })
    }

    return event
  }

  async updateEvent(id: string, request: UpdateEventRequest, actor?: User, ctx?: HttpContext) {
    logger.info('Updating event', { id })
    const event = await Event.findOrFail(id)
    const oldValues = event.toJSON()

    const data: any = {}
    if (request.name) data.name = request.name
    if (request.promotionStart) data.promotionStart = DateTime.fromJSDate(request.promotionStart)
    if (request.promotionEnd) data.promotionEnd = DateTime.fromJSDate(request.promotionEnd)
    if (request.eventStart) data.eventStart = DateTime.fromJSDate(request.eventStart)
    if (request.eventEnd) data.eventEnd = DateTime.fromJSDate(request.eventEnd)
    if (request.status) data.status = request.status
    if (request.bannerUrls !== undefined) data.bannerUrls = request.bannerUrls

    event.merge(data)
    await event.save()

    if (request.couponIds) {
      await event.related('coupons').sync(request.couponIds)
    }

    await event.load('coupons')
    logger.info('Event updated successfully', { id: event.id })

    if (actor) {
      await this.audit.log(actor, {
        event: 'marketing.event_updated',
        auditableType: 'Event',
        auditableId: event.id.toString(),
        oldValues,
        newValues: event.toJSON(),
        ctx,
      })
    }

    return event
  }

  async deleteEvent(id: string, actor?: User, ctx?: HttpContext) {
    logger.info('Deleting event', { id })
    const event = await Event.findOrFail(id)
    const oldValues = event.toJSON()
    await event.delete()
    logger.info('Event deleted successfully', { id })

    if (actor) {
      await this.audit.log(actor, {
        event: 'marketing.event_deleted',
        auditableType: 'Event',
        auditableId: id.toString(),
        oldValues,
        ctx,
      })
    }
  }

  async toggleStatus(id: string, actor?: User, ctx?: HttpContext) {
    const event = await Event.findOrFail(id)
    const oldValues = event.toJSON()
    event.status =
      event.status === PromotionStatus.ACTIVE ? PromotionStatus.INACTIVE : PromotionStatus.ACTIVE
    await event.save()
    logger.info('Event status toggled', { id, newStatus: event.status })

    if (actor) {
      await this.audit.log(actor, {
        event: 'marketing.event_status_toggled',
        auditableType: 'Event',
        auditableId: event.id.toString(),
        oldValues,
        newValues: event.toJSON(),
        ctx,
      })
    }

    return event
  }
}
