import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import { CustomerOrderReleasesService } from '#services/customer_order_releases_service'
import {
  CustomerOrderReleaseIndexSchema,
  CreateCustomerOrderReleaseRequestSchema,
} from '@pentacore/validators'
import { z } from 'zod'
import { WarehouseReleaseQueueDto, FileResourceType, FileType } from '@pentacore/models'
import UnifiedPolicy from '#policies/unified_policy'
import { PermissionAction } from '@pentacore/models'
import { FilesService } from '#services/files_service'

@inject()
export default class CustomerOrderReleasesController {
  constructor(
    protected customerOrderReleases: CustomerOrderReleasesService,
    protected filesService: FilesService
  ) {}
  async index({ logger, request, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.RELEASING_READ)
    logger.trace('Getting release forms', request.qs())

    const validateRequest = CustomerOrderReleaseIndexSchema.safeParse(request.qs())

    if (!validateRequest.success) {
      logger.warn('invalid customer order release index request', validateRequest.error.message)
      return response.badRequest(validateRequest.error.message)
    }

    const releases = await this.customerOrderReleases.index(validateRequest.data)
    logger.info('Successfully retrieved release forms', {
      total: releases.meta?.total,
      page: releases.meta?.currentPage,
      resultCount: releases.data?.length,
    })
    return response.ok({ data: releases })
  }

  async stream({ logger, params, response, bouncer }: HttpContext) {
    logger.info('Getting release forms queue for %s', params.id)
    const validateId = z.uuid().safeParse(params.id)
    if (!validateId.success) {
      logger.warn('Invalid Warehouse ID to get queue', validateId)
      return response.badRequest(validateId.error.message)
    }

    await bouncer
      .with(UnifiedPolicy)
      .authorize('warehouseAction', validateId.data, PermissionAction.RELEASING_READ)

    // Set headers for SSE
    response.response.setHeader('Content-Type', 'text/event-stream')
    response.response.setHeader('Cache-Control', 'no-cache')
    response.response.setHeader('Connection', 'keep-alive')
    response.response.setHeader('X-Accel-Buffering', 'no') // Disable Nginx buffering
    response.response.flushHeaders()

    const send = (data: WarehouseReleaseQueueDto[]) => {
      try {
        response.response.write(`data: ${JSON.stringify(data)}\n\n`)
      } catch (err) {
        logger.error('Failed to write to SSE stream', err)
      }
    }

    // Initial Send
    try {
      const orders = await this.customerOrderReleases.getQueue(validateId.data)
      send(orders)
    } catch (err) {
      logger.error('Failed initial SSE fetch', err)
    }

    // Polling interval
    const interval = setInterval(async () => {
      try {
        const queue = await this.customerOrderReleases.getQueue(validateId.data)
        send(queue)
      } catch (err) {
        logger.error('Error during SSE polling', err)
      }
    }, 2000)

    // Cleanup when client disconnects
    response.response.on('close', () => {
      clearInterval(interval)
      logger.info('SSE stream closed for %s', params.id)
    })
  }

  async getQueue({ logger, params, response, bouncer }: HttpContext) {
    logger.trace('Fetching warehouse queue for %s', params.id)
    const validateId = z.uuid().safeParse(params.id)
    if (!validateId.success) {
      logger.warn('Invalid Warehouse ID to get queue', validateId)
      return response.badRequest(validateId.error.message)
    }

    await bouncer
      .with(UnifiedPolicy)
      .authorize('warehouseAction', validateId.data, PermissionAction.RELEASING_READ)

    const queue = await this.customerOrderReleases.getQueue(validateId.data)
    return response.ok(queue)
  }

  async store({ logger, request, response, auth, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.RELEASING_MANAGE)
    logger.info('Creating new customer order release form')
    const user = auth.user
    if (!user) {
      return response.unauthorized('User must be logged in')
    }

    const payload = request.all()
    if (typeof payload.items === 'string') {
      try {
        payload.items = JSON.parse(payload.items)
      } catch (e) {
        logger.error('Failed to parse items from multipart request', { e })
      }
    }

    const { evidence: unusedEvidence, ...metadata } = payload
    const validateRequest = CreateCustomerOrderReleaseRequestSchema.safeParse(metadata)

    if (!validateRequest.success) {
      logger.warn(
        `invalid create release form request ${validateRequest.error.message}`,
        validateRequest.error
      )
      return response.badRequest(validateRequest.error.message)
    }

    const VIDEO_EXTS = new Set(['mp4', 'mov', 'avi', 'mkv', 'webm'])
    const IMAGE_EXTS = new Set(['jpg', 'jpeg', 'png', 'webp'])

    const evidenceFiles = request.files('evidence', {
      size: '20mb',
      extnames: [...IMAGE_EXTS, ...VIDEO_EXTS],
    })

    if (evidenceFiles.length === 0) {
      logger.warn('Release form submission rejected — no evidence files provided')
      return response.badRequest(
        'At least one image or video proof is required for releasing order items.'
      )
    }

    const evidenceFileIds: string[] = []
    for (const file of evidenceFiles) {
      if (!file.isValid) continue

      const ext = (file.extname ?? '').toLowerCase()
      const fileType = VIDEO_EXTS.has(ext) ? FileType.VIDEO : FileType.IMAGE
      const maxSizeMb = fileType === FileType.VIDEO ? 20 : 5

      if (file.size > maxSizeMb * 1024 * 1024) {
        logger.warn('Evidence file exceeds size limit', { ext, fileType, size: file.size })
        return response.badRequest(
          `${fileType === FileType.VIDEO ? 'Video' : 'Image'} file exceeds the ${maxSizeMb}MB limit.`
        )
      }

      const uploadedFile = await this.filesService.uploadMultipart(file, {
        resourceType: FileResourceType.RELEASE_FORM,
        resourceId: null,
        fileType,
        uploadedBy: user.id,
        folder: 'release-forms',
      })
      evidenceFileIds.push(uploadedFile.id)
    }

    const releaseForm = await this.customerOrderReleases.createReleaseForm(
      { ...validateRequest.data, evidenceFileIds },
      user.id
    )
    return response.created(releaseForm)
  }

  async addToQueue({ logger, params, response, bouncer }: HttpContext) {
    logger.trace('adding order to queue %s', params.id)
    const validateWarehouseId = z.uuid().safeParse(params.warehouse_id)
    const validateOrderNumber = z
      .union([
        z
          .string()
          .regex(/^PO-\d+$/, 'Invalid tracking ID format')
          .transform((val) => Number(val.replace('ORD-', ''))),
        z
          .string()
          .regex(/^\d+$/, 'Invalid tracking ID format')
          .transform((val) => Number(val)),
      ])
      .safeParse(params.id)

    if (!validateWarehouseId.success) {
      logger.warn('Invalid warehouse Id', validateWarehouseId.error.message)
      return response.badRequest(validateWarehouseId.error.message)
    }

    await bouncer
      .with(UnifiedPolicy)
      .authorize('warehouseAction', validateWarehouseId.data, PermissionAction.RELEASING_MANAGE)

    if (!validateOrderNumber.success) {
      logger.warn('Invalid order number', validateOrderNumber.error.message)
      return response.badRequest(validateOrderNumber.error.message)
    }

    await this.customerOrderReleases.addToQueue(validateOrderNumber.data, validateWarehouseId.data)
    return response.noContent()
  }

  async getReleaseForm({ logger, params, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.RELEASING_READ)
    logger.info('Request to download release form %s', params.id)
    const validateId = z.uuid().safeParse(params.id)

    if (!validateId.success) {
      logger.warn('Invalid Release Form ID', validateId)
      return response.badRequest(validateId.error.message)
    }

    const { pdfBuffer, releaseName } = await this.customerOrderReleases.downloadReleaseForm(
      validateId.data
    )

    response.header('Content-Type', 'application/pdf')
    response.header('Content-Disposition', `inline; filename="${releaseName}.pdf"`)
    response.header('Content-Length', String(pdfBuffer.length))
    response.header('Cache-Control', 'no-store')

    return response.send(pdfBuffer)
  }

  async getDeliveryReceipt({ logger, params, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.RELEASING_READ)
    logger.trace('Request to download delivery receipt %s', params.id)
    const validateId = z.uuid().safeParse(params.id)

    if (!validateId.success) {
      logger.warn('Invalid Release Form ID', validateId)
      return response.badRequest(validateId.error.message)
    }

    const { pdfBuffer, releaseName } = await this.customerOrderReleases.downloadDeliveryReceiptPdf(
      validateId.data
    )

    response.header('Content-Type', 'application/pdf')
    response.header('Content-Disposition', `inline; filename="${releaseName}.pdf"`)
    response.header('Content-Length', String(pdfBuffer.length))
    response.header('Cache-Control', 'no-store')

    return response.send(pdfBuffer)
  }

  async getOrderReleases({ logger, params, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.RELEASING_READ)
    logger.trace('Fetching order releases for %s', params.id)
    const validateId = z.string().min(1).safeParse(params.id)

    if (!validateId.success) {
      logger.warn('Invalid Order ID', validateId)
      return response.badRequest(validateId.error.message)
    }

    const data = await this.customerOrderReleases.getOrderReleases(validateId.data)
    return response.ok(data)
  }

  async beginProcessing({ logger, params, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.RELEASING_MANAGE)
    logger.trace('Request to begin processing for queue ID: %s', params.id)
    const queueId = Number(params.id)
    if (Number.isNaN(queueId)) {
      logger.warn('Invalid queue ID parameter for beginProcessing: %s', params.id)
      return response.badRequest('Invalid queue ID parameter')
    }

    await this.customerOrderReleases.beginProcessing(queueId)
    return response.noContent()
  }

  async cancelProcessing({ logger, params, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.RELEASING_MANAGE)
    logger.trace('Request to cancel processing for queue ID: %s', params.id)
    const queueId = Number(params.id)
    if (Number.isNaN(queueId)) {
      logger.warn('Invalid queue ID parameter for cancelProcessing: %s', params.id)
      return response.badRequest('Invalid queue ID parameter')
    }

    await this.customerOrderReleases.cancelProcessing(queueId)
    return response.noContent()
  }

  async cancelQueue({ logger, params, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.RELEASING_MANAGE)
    logger.trace('Request to cancel queue for queue ID: %s', params.id)
    const queueId = Number(params.id)
    if (Number.isNaN(queueId)) {
      logger.warn('Invalid queue ID parameter for cancelQueue: %s', params.id)
      return response.badRequest('Invalid queue ID parameter')
    }

    await this.customerOrderReleases.cancelQueue(queueId)
    return response.noContent()
  }

  async getEligibleCheckers({ logger, params, response, bouncer }: HttpContext) {
    logger.trace('Fetching eligible checkers for warehouse %s', params.warehouse_id)
    const validateId = z.uuid().safeParse(params.warehouse_id)

    if (!validateId.success) {
      logger.warn('Invalid warehouse ID for getEligibleCheckers', validateId.error.message)
      return response.badRequest(validateId.error.message)
    }

    await bouncer
      .with(UnifiedPolicy)
      .authorize('warehouseAction', validateId.data, PermissionAction.RELEASING_READ)

    const staff = await this.customerOrderReleases.getEligibleCheckers(validateId.data)
    return response.ok({ data: staff })
  }
}
