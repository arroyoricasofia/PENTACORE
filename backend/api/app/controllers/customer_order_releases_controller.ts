import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import { CustomerOrderReleasesService } from '#services/customer_order_releases_service'
import logger from '@adonisjs/core/services/logger'
import {
  CustomerOrderReleaseIndexSchema,
  CreateCustomerOrderReleaseRequestSchema,
} from '@pentacore/validators'
import { z } from 'zod'
import { WarehouseReleaseQueueDto } from '@pentacore/models'

@inject()
export default class CustomerOrderReleasesController {
  constructor(protected customerOrderReleases: CustomerOrderReleasesService) {}
  async index({ request, response }: HttpContext) {
    logger.info('Getting release forms', request.qs())

    const validateRequest = CustomerOrderReleaseIndexSchema.safeParse(request.qs())

    if (!validateRequest.success) {
      logger.warn('invalid customer order release index request', validateRequest.error)
      return response.badRequest(validateRequest.error)
    }

    const releases = await this.customerOrderReleases.index(validateRequest.data)
    logger.info('Successfully retrieved release forms', releases)
    return response.ok(releases)
  }

  async stream({ params, response }: HttpContext) {
    logger.info('Getting release forms queue for %s', params.id)
    const validateId = z.uuid().safeParse(params.id)

    if (!validateId.success) {
      logger.warn('Invalid Warehouse ID to get queue', validateId)
      return response.badRequest(validateId.error.message)
    }

    response.response.setHeader('Content-Type', 'text/event-stream')
    response.response.setHeader('Cache-Control', 'no-cache')
    response.response.setHeader('Connection', 'keep-alive')
    response.response.flushHeaders()

    const send = (data: WarehouseReleaseQueueDto[]) => {
      response.response.write(`data: ${JSON.stringify(data)}\n\n`)
    }

    const orders = await this.customerOrderReleases.getQueue(validateId.data)
    send(orders)

    const interval = setInterval(async () => {
      const queue = await this.customerOrderReleases.getQueue(validateId.data)
      send(queue)
    }, 5000)

    // Cleanup when client disconnects
    response.response.on('close', () => clearInterval(interval))
  }

  async store({ request, response, auth }: HttpContext) {
    logger.info('Creating new customer order release form')
    const user = auth.user
    if (!user) {
      return response.unauthorized('User must be logged in')
    }

    const payload = request.body()
    const validateRequest = CreateCustomerOrderReleaseRequestSchema.safeParse(payload)

    if (!validateRequest.success) {
      logger.warn('invalid create release form request', validateRequest.error)
      return response.badRequest(validateRequest.error)
    }

    const releaseForm = await this.customerOrderReleases.createReleaseForm(
      validateRequest.data,
      user.id
    )
    return response.created(releaseForm)
  }

  async addToQueue({ params, response }: HttpContext) {
    logger.info('adding order to queue %s', params.id)
    const validateWarehouseId = z.uuid().safeParse(params.warehouse_id)
    const validateOrderNumber = z
      .string()
      .regex(/^PO-\d+$/, 'Invalid tracking ID format')
      .transform((val) => Number(val.replace('PO-', '')))
      .safeParse(params.id)

    if (!validateWarehouseId.success) {
      logger.warn('Invalid warehouse Id', validateWarehouseId.error.message)
      return response.badRequest(validateWarehouseId.error.message)
    }

    if (!validateOrderNumber.success) {
      logger.warn('Invalid order number', validateOrderNumber.error.message)
      return response.badRequest(validateOrderNumber.error.message)
    }

    await this.customerOrderReleases.addToQueue(validateOrderNumber.data, validateWarehouseId.data)
    return response.noContent()
  }

  async getReleaseForm({ params, response }: HttpContext) {
    logger.info('Request to download release form %s', params.id)
    const validateId = z.uuid().safeParse(params.id)

    if (!validateId.success) {
      logger.warn('Invalid Release Form ID', validateId)
      return response.badRequest(validateId.error.message)
    }

    const pdfBuffer = await this.customerOrderReleases.downloadReleaseForm(validateId.data)

    response.header('Content-Type', 'application/pdf')
    response.header('Content-Disposition', `inline; filename="release-form-${validateId.data}.pdf"`)

    return response.send(pdfBuffer)
  }

  async getOrderReleases({ params, response }: HttpContext) {
    logger.info('Fetching order releases for %s', params.id)
    const validateId = z.uuid().safeParse(params.id)

    if (!validateId.success) {
      logger.warn('Invalid Order ID', validateId)
      return response.badRequest(validateId.error.message)
    }

    const data = await this.customerOrderReleases.getOrderReleases(validateId.data)
    return response.ok(data)
  }

  async beginProcessing({ params, response }: HttpContext) {
    logger.info('Request to begin processing for queue ID: %s', params.id)
    const queueId = Number(params.id)
    if (Number.isNaN(queueId)) {
      logger.warn('Invalid queue ID parameter for beginProcessing: %s', params.id)
      return response.badRequest('Invalid queue ID parameter')
    }

    await this.customerOrderReleases.beginProcessing(queueId)
    return response.noContent()
  }

  async cancelProcessing({ params, response }: HttpContext) {
    logger.info('Request to cancel processing for queue ID: %s', params.id)
    const queueId = Number(params.id)
    if (Number.isNaN(queueId)) {
      logger.warn('Invalid queue ID parameter for cancelProcessing: %s', params.id)
      return response.badRequest('Invalid queue ID parameter')
    }

    await this.customerOrderReleases.cancelProcessing(queueId)
    return response.noContent()
  }

  async cancelQueue({ params, response }: HttpContext) {
    logger.info('Request to cancel queue for queue ID: %s', params.id)
    const queueId = Number(params.id)
    if (Number.isNaN(queueId)) {
      logger.warn('Invalid queue ID parameter for cancelQueue: %s', params.id)
      return response.badRequest('Invalid queue ID parameter')
    }

    await this.customerOrderReleases.cancelQueue(queueId)
    return response.noContent()
  }
}
