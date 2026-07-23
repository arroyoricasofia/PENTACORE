import { z } from 'zod'
import { DeliveryMethod, SupplyType } from '@pentacore/models'
import { CustomerSocialCreateRequestSchema } from '../customer_socials/customer_social_create_request.validator.js'

export const QuotationCreateRequestSchema = z.object({
  customerId: z.uuid(),
  warehouseId: z.uuid(),
  shippingAddress: z.string().optional(),
  billingAddress: z.string().optional(),
  addressLine: z.string().optional(),
  barangay: z.string().optional(),
  cityMunicipality: z.string().optional(),
  province: z.string().optional(),
  vat: z.coerce.boolean().optional().default(true),
  customerEmail: z.email().optional(),
  customerPhone: z.string().optional(),
  shippingMethod: z.enum(DeliveryMethod),
  deliveryCharge: z.coerce.number().min(0).optional().default(0),
  socials: z.array(CustomerSocialCreateRequestSchema).optional(),
  couponId: z.coerce.number().positive().optional(),
  items: z.array(z.object({
    variationId: z.coerce.number().positive(),
    quantity: z.coerce.number().positive(),
    supply: z.enum(SupplyType).optional().default(SupplyType.GOOD),
    customPrice: z.coerce.number().positive().optional()
  })).min(1),
})

export type QuotationCreateRequest = z.infer<typeof QuotationCreateRequestSchema>
