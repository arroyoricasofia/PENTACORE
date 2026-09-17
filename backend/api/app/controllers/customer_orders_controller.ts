import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import { CustomerOrdersService } from '#services/customer_orders_service'
import { FilesService } from '#services/files_service'
import {
  CustomerOrderIndexRequestSchema,
  CustomerOrderCreateRequestSchema,
  CustomerOrderUpdateRequestSchema,
  SubmitPaymentProofRequestSchema,
} from '@pentacore/validators'
import { UserType, PermissionAction, FileResourceType, FileType } from '@pentacore/models'
import UnifiedPolicy from '#policies/unified_policy'

@inject()
export default class CustomerOrdersController {
  constructor(
    protected customerOrders: CustomerOrdersService,
    protected filesService: FilesService
  ) {}

  async index({ logger, request, response, auth, bouncer }: HttpContext) {
    logger.trace({ qs: request.qs() }, 'Received request to list customer orders')
    const user = auth.user!
    if (user.userType !== UserType.CUSTOMER && user.userType !== UserType.GUEST_CUSTOMER) {
      await bouncer
        .with(UnifiedPolicy)
        .authorize('action', [PermissionAction.ORDER_READ, PermissionAction.SALES_AGENT_SALES_READ])
    }
    const validateRequest = CustomerOrderIndexRequestSchema.safeParse(request.qs())

    if (!validateRequest.success) {
      logger.warn('Invalid customer order index request params:', validateRequest.error.message)
      return response.badRequest(validateRequest.error.message)
    }

    await user.load('warehouses')
    const filters = validateRequest.data

    logger.info(
      { userType: user.userType, userId: user.id },
      'Processing order list request for user'
    )

    if (user.userType === UserType.CUSTOMER || user.userType === UserType.GUEST_CUSTOMER) {
      filters.userId = user.id
    }

    const orders = await this.customerOrders.index(filters, user)
    return response.ok({ data: orders })
  }

  async store({ logger, request, response, auth, bouncer, ...ctx }: HttpContext) {
    logger.trace('Received request to create customer order')
    await bouncer.with(UnifiedPolicy).authorize('customerOnly')

    const validateRequest = CustomerOrderCreateRequestSchema.safeParse(request.body())

    if (!validateRequest.success) {
      logger.warn(`Invalid customer order create payload ${validateRequest.error}`)
      return response.badRequest(validateRequest.error.message)
    }

    const user = auth?.user
    const userId = user?.id

    try {
      const order = await this.customerOrders.store(validateRequest.data, userId, user, {
        logger,
        request,
        response,
        auth,
        bouncer,
        ...ctx,
      } as HttpContext)
      return response.created({ data: order, message: 'Order created successfully' })
    } catch (error: any) {
      logger.error('Failed to create customer order', error)
      // Respect structured exception status codes (e.g. 400 for insufficient wallet balance)
      const status: number = typeof error.status === 'number' ? error.status : 500
      return response.status(status).send({ message: error.message || 'Failed to create order' })
    }
  }

  async show({ logger, request, response, auth, bouncer }: HttpContext) {
    const orderId = request.param('id')
    logger.trace({ orderId }, 'Received request to show customer order details')

    const user = auth.user!
    if (user.userType !== UserType.CUSTOMER && user.userType !== UserType.GUEST_CUSTOMER) {
      await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.ORDER_READ)
    }

    const isCustomer =
      user.userType === UserType.CUSTOMER || user.userType === UserType.GUEST_CUSTOMER
    const userId = isCustomer ? user.id : undefined

    try {
      const order = await this.customerOrders.show(orderId, userId)
      return response.ok({ data: order })
    } catch (error: any) {
      if (error.name === 'E_ROW_NOT_FOUND') {
        logger.error('Customer order not found or unauthorized:', { orderId, userId })
        return response.notFound({ message: 'Order not found' })
      }
      logger.error('Failed to fetch customer order details', error)
      return response.internalServerError({
        message: error.message || 'Failed to fetch order details',
      })
    }
  }

  async update({ logger, request, response, auth, bouncer }: HttpContext) {
    const orderId = request.param('id')
    const user = auth.user!
    if (user.userType !== UserType.CUSTOMER && user.userType !== UserType.GUEST_CUSTOMER) {
      await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.ORDER_UPDATE)
    }
    const isCustomerRole =
      user.userType === UserType.CUSTOMER || user.userType === UserType.GUEST_CUSTOMER
    const role = isCustomerRole ? 'customer' : 'employee'

    logger.trace({ orderId, role }, 'Received request to update customer order')

    const validateRequest = CustomerOrderUpdateRequestSchema.safeParse(request.body())

    if (!validateRequest.success) {
      logger.warn('Invalid customer order update params', validateRequest.error.message)
      return response.badRequest(validateRequest.error.message)
    }

    try {
      const order = await this.customerOrders.update(orderId, validateRequest.data, role)
      return response.ok({ data: order })
    } catch (error: any) {
      if (error.name === 'E_ROW_NOT_FOUND') {
        logger.error('Customer order not found:', { orderId })
        return response.notFound({ message: 'Order not found' })
      }
      logger.error('Failed to update customer order', error)
      return response.internalServerError({
        message: error.message || 'Failed to update order',
      })
    }
  }

  async submitPaymentProof({ logger, request, response, auth }: HttpContext) {
    const orderId = request.param('id')
    const userId = auth.user!.id
    logger.trace('Customer submitting payment proof:', { orderId, userId })

    const validateRequest = SubmitPaymentProofRequestSchema.safeParse(request.all())
    if (!validateRequest.success) {
      logger.warn('Invalid submit payment proof params:', validateRequest.error.message)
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
        resourceId: orderId,
        fileType: FileType.PAYMENT_RECEIPT,
        uploadedBy: userId,
        folder: 'payment-proofs',
      })

      const order = await this.customerOrders.submitPaymentProof(
        orderId,
        userId,
        validateRequest.data
      )
      return response.ok({ data: order, message: 'Payment proof submitted successfully' })
    } catch (error: any) {
      if (error.name === 'E_ROW_NOT_FOUND') {
        return response.notFound({ message: 'Order not found' })
      }
      logger.error('Failed to submit payment proof', error)
      return response.badRequest({ message: error.message || 'Failed to submit payment proof' })
    }
  }

  async cancelRequest({ logger, request, response, auth }: HttpContext) {
    const orderId = request.param('id')
    const user = auth.user!
    const isCustomer =
      user.userType === UserType.CUSTOMER || user.userType === UserType.GUEST_CUSTOMER
    const userId = isCustomer ? user.id : undefined
    logger.trace('User requesting order cancellation:', { orderId, userId: user.id, isCustomer })

    try {
      const order = await this.customerOrders.cancelRequest(orderId, userId, user)
      return response.ok({ data: order, message: 'Cancel request processed successfully' })
    } catch (error: any) {
      if (error.name === 'E_ROW_NOT_FOUND') {
        return response.notFound({ message: 'Order not found' })
      }
      logger.error('Failed to submit cancel request', error)
      return response.badRequest({ message: error.message || 'Failed to submit cancel request' })
    }
  }

  async approveCancelRequest({ logger, request, response, auth, bouncer }: HttpContext) {
    const orderId = request.param('id')
    const user = auth.user!

    if (user.userType !== UserType.EMPLOYEE) {
      return response.forbidden({ message: 'Only employees can approve cancel requests.' })
    }

    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.ORDER_UPDATE)

    logger.trace('Employee approving cancel request:', { orderId })

    try {
      const order = await this.customerOrders.approveCancelRequest(orderId)
      return response.ok({ data: order, message: 'Cancel request approved successfully' })
    } catch (error: any) {
      if (error.name === 'E_ROW_NOT_FOUND') {
        return response.notFound({ message: 'Order not found' })
      }
      logger.error('Failed to approve cancel request', error)
      return response.badRequest({ message: error.message || 'Failed to approve cancel request' })
    }
  }

  async confirmCancelRequest({ logger, request, response, auth, bouncer }: HttpContext) {
    const orderId = request.param('id')
    const user = auth.user!

    if (user.userType !== UserType.EMPLOYEE) {
      return response.forbidden({ message: 'Only employees can reject cancel requests.' })
    }

    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.ORDER_UPDATE)

    logger.trace('Employee rejecting cancel request:', { orderId })

    try {
      const order = await this.customerOrders.confirmCancelRequest(orderId)
      return response.ok({ data: order, message: 'Cancel request rejected, order restored' })
    } catch (error: any) {
      if (error.name === 'E_ROW_NOT_FOUND') {
        return response.notFound({ message: 'Order not found' })
      }
      logger.error('Failed to reject cancel request', error)
      return response.badRequest({ message: error.message || 'Failed to reject cancel request' })
    }
  }
}
