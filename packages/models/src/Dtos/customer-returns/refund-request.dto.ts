import type { RefundRequestStatus } from '../../enums/refund_request_status.js'
import type { RefundType } from '../../enums/refund_type.js'
import type { CustomerOrder } from '../releasing/customer-order.dto.js'
import type { User } from '../user/user.dto.js'
import type { RefundRequestItem } from './refund-request-item.dto.js'
import type { Warehouse } from '../warehouse/warehouse.dto.js'
import type { FileDto } from '../shared/file.dto.js'

export interface RefundRequest {
  id: number
  orderId: string
  customerId: string
  refundType: RefundType
  status: RefundRequestStatus
  reason: string
  totalRefund: string | null
  refundMethod: string | null
  reviewedBy: string | null
  receivedBy: string | null
  receivedAt: string | null
  payoutConfirmedBy: string | null
  payoutConfirmedAt: string | null
  returnTrackingNumber: string | null
  returnCourier: string | null
  notes: string | null
  returnOrderId: string | null
  createdAt: string
  updatedAt: string
  order: CustomerOrder | null
  customer: User | null
  reviewer: User | null
  receiver: User | null
  payoutConfirmedByUser: User | null
  payoutApprovedByUser?: User | null
  items: RefundRequestItem[] | null
  images: FileDto[] | null
  videos: FileDto[] | null
  hasPendingPayoutApproval?: boolean
  warehouseId: string | null
  warehouse?: Warehouse | null
}



