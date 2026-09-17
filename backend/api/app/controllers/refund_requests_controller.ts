import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import logger from '@adonisjs/core/services/logger'
import { RefundRequestsService } from '#services/refund_requests_service'
import {
  RefundRequestCreateSchema,
  RefundRequestUpdateSchema,
  RefundRequestIndexSchema,
  RefundRequestConfirmReturnSchema,
  RefundRequestConfirmPayoutSchema,
} from '@pentacore/validators'
import { z } from 'zod'
import { UserType, PermissionAction, FileResourceType, FileType } from '@pentacore/models'
import UnifiedPolicy from '#policies/unified_policy'
import { FilesService } from '#services/files_service'
const paymentLogger = logger.use('payments')

@inject()
export default class RefundRequestsController {
  constructor(
    protected service: RefundRequestsService,
    protected filesService: FilesService
  ) {}

  async index({ auth, request, response, bouncer }: HttpContext) {
    paymentLogger.trace({}, 'RefundRequestsController index called')
    const user = auth.user!
    if (user.userType !== UserType.CUSTOMER && user.userType !== UserType.GUEST_CUSTOMER) {
      await bouncer
        .with(UnifiedPolicy)
        .authorize('action', [PermissionAction.REFUND_READ, PermissionAction.ORDER_READ])
    }

    const validateRequest = RefundRequestIndexSchema.safeParse(request.qs())

    if (!validateRequest.success) {
      return response.badRequest(validateRequest.error.message)
    }

    const filters = validateRequest.data

    if (user.userType === UserType.CUSTOMER || user.userType === UserType.GUEST_CUSTOMER) {
      filters.customerId = user.id
    }

    const requests = await this.service.index(filters)
    return response.ok({ data: requests })
  }

  async show({ auth, params, response, bouncer }: HttpContext) {
    paymentLogger.trace({ params }, 'RefundRequestsController show called')
    const user = auth.user!
    if (user.userType !== UserType.CUSTOMER && user.userType !== UserType.GUEST_CUSTOMER) {
      await bouncer
        .with(UnifiedPolicy)
        .authorize('action', [PermissionAction.REFUND_READ, PermissionAction.ORDER_READ])
    }

    const id = z.coerce.number().safeParse(params.id)

    if (!id.success) {
      return response.badRequest(id.error)
    }

    const isCustomer =
      user.userType === UserType.CUSTOMER || user.userType === UserType.GUEST_CUSTOMER
    const customerId = isCustomer ? user.id : undefined

    try {
      const request = await this.service.show(id.data, customerId)
      return response.ok({ data: request })
    } catch (error) {
      return response.notFound({ message: 'Refund request not found' })
    }
  }

  async store(ctx: HttpContext) {
    const { auth, request, response, bouncer } = ctx
    paymentLogger.trace({ body: request.body() }, 'RefundRequestsController store called')
    const user = auth.user!
    if (user.userType !== UserType.CUSTOMER && user.userType !== UserType.GUEST_CUSTOMER) {
      await bouncer
        .with(UnifiedPolicy)
        .authorize('action', [
          PermissionAction.REFUND_MANAGE,
          PermissionAction.QUOTATION_MANAGE,
          PermissionAction.ORDER_UPDATE,
        ])
    }

    const validateRequest = RefundRequestCreateSchema.safeParse(request.body())

    if (!validateRequest.success) {
      return response.badRequest(validateRequest.error.message)
    }

    const refundRequest = await this.service.store(validateRequest.data, user.id, user, ctx)
    return response.created({ data: refundRequest })
  }

  async update({ auth, params, request, response, bouncer }: HttpContext) {
    paymentLogger.trace({ params, body: request.body() }, 'RefundRequestsController update called')
    const user = auth.user!
    if (user.userType !== UserType.CUSTOMER && user.userType !== UserType.GUEST_CUSTOMER) {
      await bouncer
        .with(UnifiedPolicy)
        .authorize('action', [PermissionAction.REFUND_MANAGE, PermissionAction.QUOTATION_MANAGE])
    }

    const id = z.coerce.number().safeParse(params.id)
    const validateRequest = RefundRequestUpdateSchema.safeParse(request.body())

    if (!id.success || !validateRequest.success) {
      return response.badRequest({
        idError: !id.success ? id.error : null,
        bodyError: !validateRequest.success ? validateRequest.error : null,
      })
    }

    const result = await this.service.update(id.data, validateRequest.data)
    return response.ok({ data: result })
  }

  async destroy({ auth, params, response, bouncer }: HttpContext) {
    paymentLogger.trace({ params }, 'RefundRequestsController destroy called')
    const user = auth.user!
    if (user.userType !== UserType.CUSTOMER && user.userType !== UserType.GUEST_CUSTOMER) {
      await bouncer
        .with(UnifiedPolicy)
        .authorize('action', [PermissionAction.REFUND_MANAGE, PermissionAction.QUOTATION_MANAGE])
    }

    const id = z.coerce.number().safeParse(params.id)

    if (!id.success) {
      return response.badRequest(id.error)
    }

    await this.service.destroy(id.data)
    return response.noContent()
  }

  async approve({ auth, params, request, response, bouncer }: HttpContext) {
    paymentLogger.trace({ params }, 'RefundRequestsController approve called')
    const user = auth.user!
    if (user.userType !== UserType.CUSTOMER && user.userType !== UserType.GUEST_CUSTOMER) {
      await bouncer
        .with(UnifiedPolicy)
        .authorize('action', [PermissionAction.REFUND_APPROVE, PermissionAction.REFUND_MANAGE])
    }

    const id = z.coerce.number().safeParse(params.id)

    if (!id.success) {
      return response.badRequest(id.error)
    }

    const result = await this.service.approve(id.data, auth.user!.id, request.body())
    return response.ok({ data: result })
  }

  async confirmReturn({ auth, params, request, response, bouncer }: HttpContext) {
    paymentLogger.trace({ params }, 'RefundRequestsController confirmReturn called')
    const user = auth.user!
    if (user.userType !== UserType.CUSTOMER && user.userType !== UserType.GUEST_CUSTOMER) {
      await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.REFUND_MANAGE)
    }

    const id = z.coerce.number().safeParse(params.id)
    const validateRequest = RefundRequestConfirmReturnSchema.safeParse(request.body())

    if (!id.success || !validateRequest.success) {
      return response.badRequest({
        idError: !id.success ? id.error : null,
        bodyError: !validateRequest.success ? validateRequest.error : null,
      })
    }

    const result = await this.service.confirmReturn(id.data, auth.user!.id, validateRequest.data)
    return response.ok({ data: result })
  }

  async confirmPayout({ auth, params, request, response, bouncer }: HttpContext) {
    paymentLogger.trace({ params }, 'RefundRequestsController confirmPayout called')
    const user = auth.user!
    if (user.userType !== UserType.CUSTOMER && user.userType !== UserType.GUEST_CUSTOMER) {
      await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.REFUND_MANAGE)
    }

    const id = z.coerce.number().safeParse(params.id)
    const validateRequest = RefundRequestConfirmPayoutSchema.safeParse(request.body())

    if (!id.success || !validateRequest.success) {
      return response.badRequest({
        idError: !id.success ? id.error : null,
        bodyError: !validateRequest.success ? validateRequest.error : null,
      })
    }

    const result = await this.service.confirmPayout(id.data, auth.user!.id, validateRequest.data)
    return response.ok({ data: result })
  }

  async reject({ auth, params, request, response, bouncer }: HttpContext) {
    paymentLogger.trace({ params }, 'RefundRequestsController reject called')
    const user = auth.user!
    if (user.userType !== UserType.CUSTOMER && user.userType !== UserType.GUEST_CUSTOMER) {
      await bouncer
        .with(UnifiedPolicy)
        .authorize('action', [PermissionAction.REFUND_APPROVE, PermissionAction.REFUND_MANAGE])
    }

    const id = z.coerce.number().safeParse(params.id)

    if (!id.success) {
      return response.badRequest(id.error)
    }

    const result = await this.service.reject(id.data, auth.user!.id, request.body())
    return response.ok({ data: result })
  }

  async underReview({ auth, params, response, bouncer }: HttpContext) {
    paymentLogger.trace({ params }, 'RefundRequestsController underReview called')
    const user = auth.user!
    if (user.userType !== UserType.CUSTOMER && user.userType !== UserType.GUEST_CUSTOMER) {
      await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.REFUND_MANAGE)
    }

    const id = z.coerce.number().safeParse(params.id)

    if (!id.success) {
      return response.badRequest(id.error)
    }

    const result = await this.service.markAsUnderReview(id.data)
    return response.ok({ data: result })
  }

  async uploadImage({ request, response, auth }: HttpContext) {
    paymentLogger.trace({}, 'RefundRequestsController uploadFile called')

    const VIDEO_EXTS = ['mp4', 'mov', 'avi', 'mkv', 'webm']
    const IMAGE_EXTS = ['jpg', 'png', 'jpeg', 'webp']

    const file = request.file('image', {
      size: '20mb',
      extnames: [...IMAGE_EXTS, ...VIDEO_EXTS],
    })

    if (!file) {
      return response.badRequest({ message: 'A file (image or video) is required' })
    }

    if (!file.isValid) {
      return response.badRequest({ message: file.errors })
    }

    const ext = (file.extname ?? '').toLowerCase()
    const isVideo = VIDEO_EXTS.includes(ext)

    if (!isVideo && file.size > 5 * 1024 * 1024) {
      return response.badRequest({ message: 'Image files must be 5MB or smaller' })
    }

    const fileType = isVideo ? FileType.VIDEO : FileType.IMAGE

    const saved = await this.filesService.uploadMultipart(file, {
      resourceType: FileResourceType.REFUND_REQUEST,
      resourceId: null,
      fileType,
      uploadedBy: auth.user!.id,
      folder: 'refund-requests',
    })

    return response.created({ url: saved.url, fileId: saved.id, isVideo })
  }
}
