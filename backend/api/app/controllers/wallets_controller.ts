import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import WalletsService from '#services/wallets_service'
import CustomerPolicy from '#policies/customer_policy'
import logger from '@adonisjs/core/services/logger'
import { parseError } from '#helpers/error_narrowing'
import { TopUpWalletRequestSchema, WithdrawWalletRequestSchema } from '@pentacore/validators'

@inject()
export default class WalletsController {
  constructor(protected wallets: WalletsService) {}

  async index({ auth, bouncer, request, response }: HttpContext) {
    const user = auth.use('web').getUserOrFail()
    logger.info('Wallet index requested', { userId: user.id })
    await bouncer.with(CustomerPolicy).authorize('access')

    const page = request.input('page', 1)
    const pageSize = request.input('pageSize', 20)

    try {
      const result = await this.wallets.index(user.id, page, pageSize)
      return response.ok(result)
    } catch (error) {
      const parsedError = parseError(error)
      logger.error('Failed to fetch wallet index', {
        userId: user.id,
        message: parsedError.message,
        code: parsedError.code,
      })
      return response.internalServerError({ message: 'Unable to process wallet index request' })
    }
  }

  async topUp({ auth, bouncer, request, response }: HttpContext) {
    const user = auth.use('web').getUserOrFail()
    logger.info('Wallet top-up requested via controller', { userId: user.id })
    await bouncer.with(CustomerPolicy).authorize('access')

    const validateRequest = TopUpWalletRequestSchema.safeParse(request.body())
    if (!validateRequest.success) {
      logger.warn(`Wallet top-up validation failed ${validateRequest.error.message}`)
      return response.badRequest({
        message: 'Invalid top-up request',
        errors: validateRequest.error.issues,
      })
    }

    try {
      const customerName = `${user.firstName} ${user.lastName}`.trim()
      const result = await this.wallets.topUp(user.id, customerName, validateRequest.data)
      logger.info('Wallet top-up initiated successfully', {
        userId: user.id,
        xenditId: result.id,
        paymentMethodType: validateRequest.data.paymentMethodType,
        channelCode: validateRequest.data.channelCode,
      })
      return response.ok({
        message: 'Successfully initiated wallet top-up',
        ...result,
      })
    } catch (error) {
      const parsedError = parseError(error)
      logger.error('Top-up operation failed', {
        userId: user.id,
        message: parsedError.message,
        code: parsedError.code,
      })
      return response.internalServerError({ message: 'Internal error processing deposit' })
    }
  }

  async withdraw({ auth, bouncer, request, response }: HttpContext) {
    const user = auth.use('web').getUserOrFail()
    logger.info('Wallet withdrawal requested via controller', { userId: user.id })
    await bouncer.with(CustomerPolicy).authorize('access')

    const validateRequest = WithdrawWalletRequestSchema.safeParse(request.body())
    if (!validateRequest.success) {
      logger.warn('Wallet withdrawal validation failed', { errors: validateRequest.error.issues })
      return response.badRequest({
        message: 'Invalid withdrawal request',
        errors: validateRequest.error.issues,
      })
    }

    try {
      const result = await this.wallets.withdraw(user.id, validateRequest.data.amount)
      logger.info('Wallet withdrawal completed successfully', {
        userId: user.id,
        newBalance: result.balance,
      })
      return response.ok({
        message: 'Successfully withdrew from wallet',
        ...result,
      })
    } catch (error: any) {
      const parsedError = parseError(error)

      logger.error('Withdrawal operation failed', {
        userId: user.id,
        message: parsedError.message,
        code: parsedError.code,
      })

      if (error.status === 400 || parsedError.message.includes('Insufficient')) {
        return response.badRequest({ message: parsedError.message })
      }

      return response.internalServerError({ message: 'Internal error processing withdrawal' })
    }
  }
}
