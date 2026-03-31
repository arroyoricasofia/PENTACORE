import logger from '@adonisjs/core/services/logger'
import Event from '#models/event'
import { DateTime } from 'luxon'
import type { CreateEventRequest, UpdateEventRequest, PageRequest } from '@pentacore/validators'
import { PromotionStatus } from '@pentacore/models'

export class EventsService {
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

  async createEvent(request: CreateEventRequest) {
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
    return event
  }

  async updateEvent(id: string, request: UpdateEventRequest) {
    logger.info('Updating event', { id })
    const event = await Event.findOrFail(id)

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
    return event
  }

  async deleteEvent(id: string) {
    logger.info('Deleting event', { id })
    const event = await Event.findOrFail(id)
    await event.delete()
    logger.info('Event deleted successfully', { id })
  }

  async toggleStatus(id: string) {
    const event = await Event.findOrFail(id)
    event.status =
      event.status === PromotionStatus.ACTIVE ? PromotionStatus.INACTIVE : PromotionStatus.ACTIVE
    await event.save()
    logger.info('Event status toggled', { id, newStatus: event.status })
    return event
  }
}
