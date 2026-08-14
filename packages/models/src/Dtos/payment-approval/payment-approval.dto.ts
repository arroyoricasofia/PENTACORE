import type { PaymentApprovalStatus } from '../../enums/payment_approval_status.js'
import type { PaymentApprovalType } from '../../enums/payment_approval_type.js'
import type { PaymentChannel } from '../../enums/payment_channel.js'
import type { PaymentDestination } from '../../enums/payment_destination.js'
import type { User } from '../user/user.dto.js'

export interface PaymentApprovalHistory {
  id: number
  approvalId: string
  status: PaymentApprovalStatus
  decidedByUserId: string | null
  decidedAt: string | null
  decisionNote: string | null
  proofUrl?: string | null
  createdAt: string
  decidedBy?: User | { firstName: string; lastName: string } | null
}

export interface PaymentApproval {
  id: string
  targetType: PaymentApprovalType
  targetId: string
  status: PaymentApprovalStatus
  channel: PaymentChannel
  destination: PaymentDestination
  requestedByUserId: string | null
  amount?: number | null
  paymentMethod?: string | null
  source?: string | null
  xenditPaymentId?: string | null
  xenditReferenceId?: string | null
  createdAt: string
  updatedAt: string
  requestedBy?: User | { firstName: string; lastName: string } | null
  customerOrder?: { id: string; trackingId?: string; trackingIdNumber?: number } | null
  histories?: PaymentApprovalHistory[]
  currentStatus?: PaymentApprovalHistory | null
}

export type PaymentApprovalRecord = PaymentApproval
