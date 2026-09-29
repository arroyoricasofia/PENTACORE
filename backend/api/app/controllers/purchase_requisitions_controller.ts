import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import { Exception } from '@adonisjs/core/exceptions'
import { z } from 'zod'
import {
  PurchaseRequisitionIndexRequestSchema,
  PurchaseRequisitionCreateRequestSchema,
  PurchaseRequisitionUpdateRequestSchema,
} from '@pentacore/validators'
import PurchaseRequisitionsService from '#services/purchase_requisitions_service'
import UnifiedPolicy from '#policies/unified_policy'
import { PermissionAction } from '@pentacore/models'

@inject()
export default class PurchaseRequisitionsController {
  constructor(protected requisitions: PurchaseRequisitionsService) {}

  private summarizeBody(body: unknown): Record<string, unknown> {
    if (!body || typeof body !== 'object') {
      return { hasBody: false }
    }

    const payload = body as {
      warehouseId?: unknown
      note?: unknown
      items?: unknown
    }

    return {
      hasBody: true,
      hasWarehouseId: typeof payload.warehouseId === 'string',
      hasNote: payload.note !== undefined,
      itemCount: Array.isArray(payload.items) ? payload.items.length : 0,
    }
  }

  private formatError(error: unknown): Record<string, unknown> {
    if (error instanceof Exception) {
      return {
        name: error.name,
        message: error.message,
        status: error.status,
      }
    }

    if (error instanceof Error) {
      return {
        name: error.name,
        message: error.message,
      }
    }

    return {
      name: 'UnknownError',
      message: String(error),
    }
  }

  async index({ logger, request, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.PROCUREMENT_READ)
    const startedAt = Date.now()
    const queryParams = request.qs()
    logger.trace('Purchase requisitions index request received', queryParams)

    const validateRequest = PurchaseRequisitionIndexRequestSchema.safeParse(queryParams)

    if (!validateRequest.success) {
      logger.warn('Purchase requisitions index request validation failed', {
        issues: validateRequest.error.issues,
      })
      return response.badRequest(validateRequest.error.message)
    }

    const paymentStatus =
      (queryParams.paymentStatus as 'all' | 'paid' | 'unpaid' | undefined) ||
      validateRequest.data.paymentStatus

    logger.trace('Purchase requisitions index request validated', {
      page: validateRequest.data.page,
      pageSize: validateRequest.data.pageSize,
      hasWarehouseFilter: Boolean(validateRequest.data.warehouseId),
      hasStatusFilter: Boolean(validateRequest.data.status),
      hasPaymentStatusFilter: Boolean(paymentStatus && paymentStatus !== 'all'),
      hasQuery: Boolean(validateRequest.data.query),
    })

    const { paginated, pendingCount } = await this.requisitions.index({
      ...validateRequest.data,
      paymentStatus,
    })
    const serialized = paginated.toJSON()
    logger.trace('Purchase requisitions index response ready', {
      total: serialized.meta.total,
      perPage: serialized.meta.perPage,
      currentPage: serialized.meta.currentPage,
      resultCount: serialized.data.length,
      pendingCount,
      durationMs: Date.now() - startedAt,
    })

    return response.ok({
      data: serialized.data,
      meta: serialized.meta,
      pendingCount,
    })
  }

  async show({ logger, params, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.PROCUREMENT_READ)
    const startedAt = Date.now()
    logger.trace('Purchase requisition show request received', { id: params.id })

    const validateId = z.string().min(1).safeParse(params.id)

    if (!validateId.success) {
      logger.warn('Purchase requisition show request validation failed', {
        id: params.id,
        issues: validateId.error.issues,
      })
      return response.badRequest(validateId.error)
    }

    try {
      const requisition = await this.requisitions.show(validateId.data)
      logger.trace('Purchase requisition show response ready', {
        id: validateId.data,
        status: requisition.status,
        itemCount: requisition.items?.length ?? 0,
        durationMs: Date.now() - startedAt,
      })
      return response.ok({ data: requisition })
    } catch (error: unknown) {
      logger.error('Purchase requisition show failed', {
        id: validateId.data,
        ...this.formatError(error),
      })

      if (error instanceof Exception) {
        return response.status(error.status).send({ message: error.message })
      }
      return response.notFound({ message: 'Purchase requisition not found' })
    }
  }

  async store({ logger, auth, request, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.PROCUREMENT_MANAGE)
    const startedAt = Date.now()
    const requestBody = request.body()
    logger.trace('Purchase requisition store request received', {
      userId: auth.user?.id,
      ...this.summarizeBody(requestBody),
    })

    const validateRequest = PurchaseRequisitionCreateRequestSchema.safeParse(requestBody)

    if (!validateRequest.success) {
      logger.warn('Purchase requisition store request validation failed', {
        userId: auth.user?.id,
        issues: validateRequest.error.issues,
      })
      return response.badRequest(validateRequest.error.message)
    }

    logger.trace('Purchase requisition store request validated', {
      userId: auth.user?.id,
      warehouseId: validateRequest.data.warehouseId,
      itemCount: validateRequest.data.items.length,
      hasNote: validateRequest.data.note !== undefined,
    })

    try {
      const requisition = await this.requisitions.createRequisition(
        validateRequest.data,
        auth.user!.id
      )
      logger.trace('Purchase requisition store completed', {
        id: requisition.id,
        userId: auth.user?.id,
        durationMs: Date.now() - startedAt,
      })
      return response.created({ data: requisition })
    } catch (error: unknown) {
      logger.error('Purchase requisition store failed', {
        userId: auth.user?.id,
        ...this.formatError(error),
      })

      if (error instanceof Exception) {
        return response.status(error.status).send({ message: error.message })
      }

      return response.internalServerError({
        message: 'Failed to create purchase requisition',
        details: error instanceof Error ? error.message : String(error),
      })
    }
  }

  async update({ logger, params, request, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.PROCUREMENT_MANAGE)
    const startedAt = Date.now()
    const requestBody = request.body()
    logger.trace('Purchase requisition update request received', {
      id: params.id,
      ...this.summarizeBody(requestBody),
    })

    const validateId = z.uuid().safeParse(params.id)
    const validateRequest = PurchaseRequisitionUpdateRequestSchema.safeParse(requestBody)

    if (!validateId.success) {
      logger.warn('Purchase requisition update id validation failed', {
        id: params.id,
        issues: validateId.error.issues,
      })
      return response.badRequest(validateId.error)
    }

    if (!validateRequest.success) {
      logger.warn('Purchase requisition update payload validation failed', {
        id: validateId.data,
        issues: validateRequest.error.issues,
      })
      return response.badRequest(validateRequest.error.message)
    }

    logger.trace('Purchase requisition update request validated', {
      id: validateId.data,
      itemCount: validateRequest.data.items.length,
      hasNote: validateRequest.data.note !== undefined,
    })

    try {
      const requisition = await this.requisitions.updateRequisition(
        validateId.data,
        validateRequest.data
      )
      logger.trace('Purchase requisition update completed', {
        id: requisition.id,
        durationMs: Date.now() - startedAt,
      })
      return response.ok({ data: requisition })
    } catch (error: unknown) {
      logger.error('Purchase requisition update failed', {
        id: validateId.data,
        ...this.formatError(error),
      })

      if (error instanceof Exception) {
        return response.status(error.status).send({ message: error.message })
      }

      return response.internalServerError({
        message: 'Failed to update purchase requisition',
        details: error instanceof Error ? error.message : String(error),
      })
    }
  }

  async destroy({ logger, params, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.PROCUREMENT_MANAGE)
    const startedAt = Date.now()
    logger.trace('Purchase requisition cancel request received', { id: params.id })

    const validateId = z.uuid().safeParse(params.id)

    if (!validateId.success) {
      logger.warn('Purchase requisition cancel request validation failed', {
        id: params.id,
        issues: validateId.error.issues,
      })
      return response.badRequest(validateId.error)
    }

    try {
      await this.requisitions.deleteRequisition(validateId.data)
      logger.trace('Purchase requisition cancel completed', {
        id: validateId.data,
        durationMs: Date.now() - startedAt,
      })
      return response.ok({ message: 'Purchase requisition cancelled successfully' })
    } catch (error: unknown) {
      logger.error('Purchase requisition cancel failed', {
        id: validateId.data,
        ...this.formatError(error),
      })

      if (error instanceof Exception) {
        return response.status(error.status).send({ message: error.message })
      }

      return response.internalServerError({
        message: 'Failed to cancel purchase requisition',
        details: error instanceof Error ? error.message : String(error),
      })
    }
  }

  async download({ auth, logger, params, request, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.PROCUREMENT_READ)
    const startedAt = Date.now()
    logger.trace('Purchase requisition PDF download request received', { id: params.id })

    const validateId = z.uuid().safeParse(params.id)

    if (!validateId.success) {
      logger.warn('Purchase requisition download request validation failed', {
        id: params.id,
        issues: validateId.error.issues,
      })
      return response.badRequest(validateId.error)
    }

    const type = request.input('type') as 'requisition' | 'receipt' | undefined

    // Load the downloader's roles so the template can render "Name - Role"
    const downloader = auth.user
    if (downloader) {
      try {
        await downloader.load('roles')
      } catch {
        // roles not critical — proceed without them
      }
    }

    try {
      const { pdfBuffer, requisitionName } = await this.requisitions.downloadRequisition(
        validateId.data,
        type,
        downloader
      )

      response.header('Content-Type', 'application/pdf')
      response.header('Content-Disposition', `inline; filename="${requisitionName}.pdf"`)
      response.header('Content-Length', String(pdfBuffer.length))
      response.header('Cache-Control', 'no-store')

      logger.trace('Purchase requisition PDF download completed', {
        id: validateId.data,
        durationMs: Date.now() - startedAt,
      })

      return response.send(pdfBuffer)
    } catch (error: unknown) {
      logger.error('Purchase requisition PDF download failed', {
        id: validateId.data,
        ...this.formatError(error),
      })

      if (error instanceof Exception) {
        return response.status(error.status).send({ message: error.message })
      }

      return response.internalServerError({
        message: 'Failed to generate purchase request PDF',
        details: error instanceof Error ? error.message : String(error),
      })
    }
  }
}
