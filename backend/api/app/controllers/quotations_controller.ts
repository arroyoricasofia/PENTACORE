import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import { QuotationsService } from '#services/quotations_service'
import {
  QuotationCreateRequestSchema,
  QuotationUpdateRequestSchema,
  SubmitPaymentProofRequestSchema,
  UuidSchema,
} from '@pentacore/validators'
import UnifiedPolicy from '#policies/unified_policy'
import { PermissionAction, FileResourceType, FileType } from '@pentacore/models'
import { FilesService } from '#services/files_service'

@inject()
export default class QuotationsController {
  constructor(
    protected quotations: QuotationsService,
    protected filesService: FilesService
  ) {}

  async store(ctx: HttpContext) {
    const { logger, request, response, bouncer, auth } = ctx
    logger.trace('QuotationsController store called', { body: request.body() })
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.QUOTATION_MANAGE)
    const validateRequest = QuotationCreateRequestSchema.safeParse(request.body())

    if (!validateRequest.success) {
      logger.warn(
        'Invalid parameters for QuotationsController store',
        validateRequest.error.message
      )
      return response.badRequest(validateRequest.error.message)
    }

    const order = await this.quotations.store(validateRequest.data, auth.user, ctx)
    logger.trace('QuotationsController store succeeded', { orderId: order.id })
    return response.created({ data: order })
  }

  async update({ logger, params, request, response, bouncer }: HttpContext) {
    logger.trace('QuotationsController update called', { params, body: request.body() })
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.QUOTATION_MANAGE)
    const validateId = UuidSchema.safeParse(params)
    const validateRequest = QuotationUpdateRequestSchema.safeParse(request.body())

    if (!validateId.success || !validateRequest.success) {
      return response.badRequest({
        idError: !validateId.success ? validateId.error : null,
        bodyError: !validateRequest.success ? validateRequest.error : null,
      })
    }

    const order = await this.quotations.update(validateId.data.id, validateRequest.data)
    logger.trace('QuotationsController update succeeded', { orderId: order.id })
    return response.ok({ data: order })
  }

  async destroy({ logger, params, response, bouncer }: HttpContext) {
    logger.trace('QuotationsController destroy called', { params })
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.QUOTATION_MANAGE)
    const validateId = UuidSchema.safeParse(params)

    if (!validateId.success) {
      return response.badRequest(validateId.error)
    }

    await this.quotations.destroy(validateId.data.id)
    logger.trace('QuotationsController destroy succeeded', { quotationId: validateId.data.id })
    return response.noContent()
  }

  async confirm({ logger, params, request, response, auth, bouncer }: HttpContext) {
    logger.trace('QuotationsController confirm called', { params })
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.QUOTATION_MANAGE)
    const validateId = UuidSchema.safeParse(params)

    if (!validateId.success) {
      return response.badRequest(validateId.error)
    }

    const validateRequest = SubmitPaymentProofRequestSchema.safeParse(request.all())
    if (!validateRequest.success) {
      return response.badRequest(validateRequest.error.message)
    }

    const proofFile = request.file('proofImage', {
      size: '5mb',
      extnames: ['jpg', 'png', 'jpeg', 'webp'],
    })

    if (!proofFile) {
      return response.badRequest({ message: 'Proof image is required' })
    }

    if (!proofFile.isValid) {
      return response.badRequest({ message: proofFile.errors })
    }

    try {
      await this.filesService.uploadMultipart(proofFile, {
        resourceType: FileResourceType.CUSTOMER_ORDER,
        resourceId: validateId.data.id,
        fileType: FileType.PAYMENT_RECEIPT,
        uploadedBy: auth.user?.id,
        folder: 'payment-proofs',
      })

      const order = await this.quotations.submitPaymentProof(
        validateId.data.id,
        auth.user,
        validateRequest.data
      )
      logger.trace('QuotationsController confirm succeeded', { orderId: order.id })
      return response.ok({ data: order, message: 'Payment proof submitted successfully' })
    } catch (error: any) {
      if (error.name === 'E_ROW_NOT_FOUND') {
        return response.notFound({ message: 'Quotation order not found' })
      }
      logger.error('Failed to submit payment proof for quotation', error)
      return response.badRequest({ message: error.message || 'Failed to submit payment proof' })
    }
  }

  async downloadPdf({ logger, params, response, bouncer }: HttpContext) {
    logger.trace('QuotationsController downloadPdf called', { params })
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.QUOTATION_READ)
    const validateId = UuidSchema.safeParse(params)

    if (!validateId.success) {
      return response.badRequest(validateId.error)
    }

    const { pdfBuffer, quotationName } = await this.quotations.downloadQuotationPdf(
      validateId.data.id
    )

    logger.trace('QuotationsController downloadPdf serving PDF', {
      quotationName,
      bytes: pdfBuffer.length,
    })

    response.header('Content-Type', 'application/pdf')
    response.header('Content-Disposition', `attachment; filename="${quotationName}.pdf"`)
    response.header('Content-Length', String(pdfBuffer.length))
    response.header('Cache-Control', 'no-store')
    return response.send(pdfBuffer)
  }

  async downloadDeliveryReceiptPdf({ logger, params, response, bouncer }: HttpContext) {
    logger.trace('QuotationsController downloadDeliveryReceiptPdf called', { params })
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.QUOTATION_READ)
    const validateId = UuidSchema.safeParse(params)

    if (!validateId.success) {
      return response.badRequest(validateId.error)
    }

    const { pdfBuffer, invoiceName } = await this.quotations.downloadDeliveryReceiptPdf(
      validateId.data.id
    )

    logger.trace('QuotationsController downloadDeliveryReceiptPdf serving PDF', {
      invoiceName,
      bytes: pdfBuffer.length,
    })

    response.header('Content-Type', 'application/pdf')
    response.header('Content-Disposition', `attachment; filename="${invoiceName}.pdf"`)
    response.header('Content-Length', String(pdfBuffer.length))
    response.header('Cache-Control', 'no-store')
    return response.send(pdfBuffer)
  }
}
