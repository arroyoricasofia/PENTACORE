import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import {
  InventoryOrderIndexRequestSchema,
  ConfirmPurchaseOrderRequestSchema,
} from '@pentacore/validators'
import InventoryOrdersService from '#services/inventory_orders_service'
import { z } from 'zod'
import UnifiedPolicy from '#policies/unified_policy'
import {
  PermissionAction,
  StockMovementTransaction,
  StockMovementReference,
  InventoryOrderType,
  FileResourceType,
} from '@pentacore/models'
import InventoryOrder from '#models/inventory_order'
import { FilesService } from '#services/files_service'

@inject()
export default class InventoryOrdersController {
  constructor(
    protected inventoryOrders: InventoryOrdersService,
    protected files: FilesService
  ) {}

  async index({ logger, request, response, auth, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.RECEIVING_READ)
    logger.trace('Fetching inventory orders with query parameters', request.qs())
    const validateRequest = InventoryOrderIndexRequestSchema.safeParse(request.qs())

    if (!validateRequest.success) {
      logger.warn('Invalid inventory order index request parameters', validateRequest.error.message)
      return response.badRequest(validateRequest.error.message)
    }

    const user = auth.user!
    await user.load('warehouses')

    const [inventoryOrders, pendingCount] = await Promise.all([
      this.inventoryOrders.inventoryOrdersIndex(validateRequest.data, user),
      this.inventoryOrders.getPendingCount(user),
    ])

    const serialized = inventoryOrders.toJSON()
    return response.ok({
      orders: serialized.data,
      meta: serialized.meta,
      summary: { pendingCount },
    })
  }

  async show({ logger, params, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.RECEIVING_READ)
    logger.trace('Retrieving inventory order details with parameters', params)
    const validateId = z.string().min(1).safeParse(params.id)

    if (!validateId.success) {
      logger.warn('Invalid inventory order ID provided', validateId.error)
      return response.badRequest(validateId.error)
    }

    const inventoryOrderDetails = await this.inventoryOrders.getInventoryOrder(params.id)

    if (!inventoryOrderDetails) {
      logger.warn('Inventory order not found with ID', { inventoryOrderId: params.id })
      return response.notFound({ message: 'Inventory order not found' })
    }

    return response.ok({ data: inventoryOrderDetails })
  }

  async destroy({ logger, params, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.RECEIVING_MANAGE)
    logger.trace('Cancelling inventory order with parameters,', params)
    const validateId = z.uuid().safeParse(params.id)

    if (!validateId.success) {
      logger.warn('Invalid inventory order ID provided for cancellation', validateId.error)
      return response.badRequest(validateId.error)
    }

    try {
      await this.inventoryOrders.deleteInventoryOrder(params.id)
      logger.info('Inventory order cancelled successfully', { inventoryOrderId: params.id })
      return response.ok({ message: 'Inventory order cancelled successfully' })
    } catch (error) {
      logger.error('Error cancelling inventory order', error)
      return response.internalServerError({ message: 'Failed to cancel inventory order' })
    }
  }

  async confirm({ logger, auth, params, request, response, bouncer }: HttpContext) {
    logger.trace('Confirming inventory order with request data', {
      orderId: params.id,
      body: request.body(),
    })
    const validateId = z.uuid().safeParse(params.id)

    if (!validateId.success) {
      logger.warn('Invalid inventory order ID provided for confirmation', validateId.error)
      return response.badRequest(validateId.error)
    }

    const inventoryOrder = await InventoryOrder.findOrFail(validateId.data)
    if (inventoryOrder.type === InventoryOrderType.RETURN) {
      await inventoryOrder.load('refundRequest')
    }

    await bouncer
      .with(UnifiedPolicy)
      .authorize('warehouseAction', inventoryOrder.warehouseId, PermissionAction.RECEIVING_MANAGE)

    const validateRequest = ConfirmPurchaseOrderRequestSchema.safeParse(request.body())

    if (!validateRequest.success) {
      logger.warn('Invalid confirmation request', validateRequest.error.message)
      return response.badRequest(validateRequest.error.message)
    }

    try {
      await this.inventoryOrders.confirmInventoryOrder(
        validateId.data,
        auth.user!.id,
        validateRequest.data.items,
        StockMovementTransaction.RETURN,
        StockMovementReference.ReturnOrder,
        inventoryOrder.refundRequest ? inventoryOrder.refundRequest.id.toString() : validateId.data,
        validateRequest.data.staff,
        validateRequest.data.note,
        validateRequest.data.receivedPallets,
        validateRequest.data.warehouseId,
        undefined,
        auth.user!,
        undefined,
        validateRequest.data.discrepancies,
        validateRequest.data.attachmentIds,
        validateRequest.data.receivedAt
      )
      logger.trace('Return order confirmed successfully')
      return response.ok({ message: 'Return order confirmed successfully' })
    } catch (error) {
      logger.error('Error confirming return order', error)
      const message = error instanceof Error ? error.message : String(error)
      const status = (error as any)?.status || 400
      return response.status(status).send({ message: message || 'Failed to confirm return order' })
    }
  }

  async finalize({ logger, params, auth, response, bouncer }: HttpContext) {
    logger.trace('Finalizing inventory order', { id: params.id })
    const validateId = z.uuid().safeParse(params.id)

    if (!validateId.success) {
      logger.warn('Invalid inventory order ID provided for finalization', validateId.error)
      return response.badRequest(validateId.error)
    }

    const inventoryOrder = await InventoryOrder.findOrFail(validateId.data)

    await bouncer
      .with(UnifiedPolicy)
      .authorize('warehouseAction', inventoryOrder.warehouseId, PermissionAction.RECEIVING_CONFIRM)

    try {
      await this.inventoryOrders.finalizeInventoryOrder(validateId.data, auth.user!.id, auth.user!)
      logger.trace('Inventory order finalized successfully')
      return response.ok({ message: 'Inventory order finalized successfully' })
    } catch (error) {
      logger.error('Error finalizing inventory order', error)
      const message = error instanceof Error ? error.message : String(error)
      if (message.startsWith('Insufficient') || message.includes('Only received')) {
        return response.status(422).send({ message })
      }
      return response.internalServerError({ message: 'Failed to finalize inventory order' })
    }
  }

  async uploadAttachment({ logger, request, response, auth, bouncer }: HttpContext) {
    logger.trace('Inventory Orders uploadAttachment called')
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.RECEIVING_MANAGE)

    const file = request.file('file', {
      size: '25mb',
      extnames: ['jpg', 'jpeg', 'png', 'webp', 'pdf', 'mp4', 'mov', 'webm'],
    })

    if (!file) {
      return response.badRequest({ message: 'File is required' })
    }

    if (!file.isValid) {
      return response.badRequest({ message: file.errors })
    }

    try {
      const uploadedFile = await this.files.uploadMultipart(file, {
        resourceType: FileResourceType.INVENTORY_ORDER,
        resourceId: null,
        uploadedBy: auth.user!.id,
        folder: 'inventory_orders',
      })
      return response.created({ url: uploadedFile.url, fileId: uploadedFile.id })
    } catch (error) {
      logger.error('Failed to upload file attachment', { error })
      return response.internalServerError({ message: 'Unable to upload file attachment' })
    }
  }
}
