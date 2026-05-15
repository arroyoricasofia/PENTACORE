import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import PaymentApprovalsService from '#services/payment_approvals_service'
import {
  PaymentApprovalsDecisionRequestSchema,
  PaymentApprovalsIndexRequestSchema,
} from '@pentacore/validators'
import logger from '@adonisjs/core/services/logger'
import UnifiedPolicy from '#policies/unified_policy'
import { PermissionAction } from '@pentacore/models'
const paymentLogger = logger.use('payments')

@inject()
export default class PaymentApprovalsController {
  constructor(protected paymentApprovals: PaymentApprovalsService) {}

  async index({ auth, request, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.PAYMENT_APPROVAL_READ)
    const user = auth.user!
    paymentLogger.trace(
      { userId: user.id, userType: user.userType, qs: request.qs() },
      'Payment approvals index requested'
    )

    const validateRequest = PaymentApprovalsIndexRequestSchema.safeParse(request.qs())
    if (!validateRequest.success) {
      paymentLogger.warn(
        { userId: user.id, issues: validateRequest.error.issues },
        'Payment approvals index validation failed'
      )
      return response.badRequest(validateRequest.error.message)
    }

    try {
      const approvals = await this.paymentApprovals.index(validateRequest.data)
      paymentLogger.info(
        {
          userId: user.id,
          filters: validateRequest.data,
          count: approvals.length,
          meta: approvals.getMeta(),
        },
        'Payment approvals index fetched'
      )
      return response.ok(approvals)
    } catch (error) {
      paymentLogger.error(
        { userId: user.id, filters: validateRequest.data, error },
        'Payment approvals index failed'
      )
      throw error
    }
  }

  async decide({ auth, request, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.PAYMENT_APPROVAL_MANAGE)
    const user = auth.user!
    const id = request.param('id')
    paymentLogger.info(
      { userId: user.id, userType: user.userType, approvalId: id },
      'Payment approval decision requested'
    )

    const validateRequest = PaymentApprovalsDecisionRequestSchema.safeParse(request.body())
    if (!validateRequest.success) {
      paymentLogger.warn(
        { userId: user.id, approvalId: id, issues: validateRequest.error.issues },
        'Payment approval decision validation failed'
      )
      return response.badRequest(validateRequest.error.message)
    }

    try {
      const approval = await this.paymentApprovals.decide(id, user.id, validateRequest.data)
      paymentLogger.info(
        {
          userId: user.id,
          approvalId: id,
          decision: validateRequest.data.decision,
          targetType: approval.targetType,
          targetId: approval.targetId,
        },
        'Payment approval decision completed'
      )

      return response.ok({
        message: `Request ${validateRequest.data.decision}`,
        data: approval,
      })
    } catch (error) {
      paymentLogger.error(
        {
          userId: user.id,
          approvalId: id,
          decision: validateRequest.data.decision,
          error,
        },
        'Payment approval decision failed'
      )
      throw error
    }
  }
}
