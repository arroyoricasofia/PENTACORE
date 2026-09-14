import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import { randomUUID } from 'node:crypto'
import WalletsService from '#services/wallets_service'
import { FilesService } from '#services/files_service'
import CustomerPolicy from '#policies/customer_policy'
import logger from '@adonisjs/core/services/logger'
import { parseError } from '#helpers/error_narrowing'
import { TopUpWalletRequestSchema, WithdrawWalletRequestSchema } from '@pentacore/validators'
import { FileResourceType, FileType } from '@pentacore/models'
const paymentLogger = logger.use('payments')

@inject()
export default class WalletsController {
  constructor(
    protected wallets: WalletsService,
    protected filesService: FilesService
  ) {}

  async index({ auth, bouncer, request, response }: HttpContext) {
    const user = auth.use('web').getUserOrFail()
    paymentLogger.info({ userId: user.id }, 'Wallet index requested')
    await bouncer.with(CustomerPolicy).authorize('access')

    const page = request.input('page', 1)
    const pageSize = request.input('pageSize', 20)

    try {
      const result = await this.wallets.index(user.id, page, pageSize)
      return response.ok(result)
    } catch (error) {
      const parsedError = parseError(error)
      paymentLogger.error(
        {
          userId: user.id,
          message: parsedError.message,
          code: parsedError.code,
        },
        'Failed to fetch wallet index'
      )
      return response.internalServerError({ message: 'Unable to process wallet index request' })
    }
  }

  async topUp({ auth, bouncer, request, response }: HttpContext) {
    const user = auth.use('web').getUserOrFail()
    paymentLogger.info({ userId: user.id }, 'Wallet top-up requested via controller')
    await bouncer.with(CustomerPolicy).authorize('access')

    const validateRequest = TopUpWalletRequestSchema.safeParse(request.body())
    if (!validateRequest.success) {
      paymentLogger.warn(`Wallet top-up validation failed ${validateRequest.error.message}`)
      return response.badRequest({
        message: 'Invalid top-up request',
        errors: validateRequest.error.issues,
      })
    }

    const proofFile = request.file('proofImage', {
      size: '5mb',
      extnames: ['jpg', 'png', 'jpeg', 'webp'],
    })

    if (!proofFile) {
      return response.badRequest({ message: 'Payment proof image is required' })
    }

    if (!proofFile.isValid) {
      return response.badRequest({ message: proofFile.errors })
    }

    try {
      const referenceId = `topup-${randomUUID()}`

      const fileRecord = await this.filesService.uploadMultipart(proofFile, {
        resourceType: FileResourceType.PAYMENT_APPROVAL,
        resourceId: referenceId,
        fileType: FileType.PAYMENT_RECEIPT,
        uploadedBy: user.id,
        folder: 'wallet-topup-proofs',
      })
      const proofUrl = await this.filesService.getUrl(fileRecord)

      const customerName = `${user.firstName} ${user.lastName}`.trim()
      const result = await this.wallets.topUp(
        user.id,
        customerName,
        validateRequest.data.amount,
        proofUrl,
        validateRequest.data.channel,
        validateRequest.data.destination,
        referenceId
      )

      paymentLogger.info(
        { userId: user.id, approvalId: result.approvalId, amount: validateRequest.data.amount },
        'Wallet top-up submitted for approval'
      )
      return response.ok({
        message: 'Successfully submitted wallet top-up request for approval',
        ...result,
      })
    } catch (error) {
      const parsedError = parseError(error)
      paymentLogger.error(
        {
          userId: user.id,
          message: parsedError.message,
          code: parsedError.code,
        },
        'Top-up operation failed'
      )
      return response.internalServerError({ message: 'Internal error processing deposit' })
    }
  }

  async withdraw({ auth, bouncer, request, response }: HttpContext) {
    const user = auth.use('web').getUserOrFail()
    paymentLogger.info({ userId: user.id }, 'Wallet withdrawal requested via controller')
    await bouncer.with(CustomerPolicy).authorize('access')

    const validateRequest = WithdrawWalletRequestSchema.safeParse(request.body())
    if (!validateRequest.success) {
      paymentLogger.warn(
        { errors: validateRequest.error.issues },
        'Wallet withdrawal validation failed'
      )
      return response.badRequest({
        message: 'Invalid withdrawal request',
        errors: validateRequest.error.issues,
      })
    }

    try {
      const result = await this.wallets.withdraw(user.id, validateRequest.data.amount)
      paymentLogger.info(
        {
          userId: user.id,
          newBalance: result.balance,
        },
        'Wallet withdrawal completed successfully'
      )
      return response.ok({
        message: 'Successfully withdrew from wallet',
        ...result,
      })
    } catch (error: any) {
      const parsedError = parseError(error)

      paymentLogger.error(
        {
          userId: user.id,
          message: parsedError.message,
          code: parsedError.code,
        },
        'Withdrawal operation failed'
      )

      if (error.status === 400 || parsedError.message.includes('Insufficient')) {
        return response.badRequest({ message: parsedError.message })
      }

      return response.internalServerError({ message: 'Internal error processing withdrawal' })
    }
  }
}
