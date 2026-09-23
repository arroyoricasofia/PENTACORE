import { z } from 'zod'
import { DeliveryMethod, SupplyType } from '@pentacore/models'
import { CustomerSocialCreateRequestSchema } from '../customer_socials/customer_social_create_request.validator.js'
import { optionalPhoneValidator } from '../shared/phone.validator.js'

export const QuotationCreateRequestSchema = z.object({
  customerId: z.uuid(),
  warehouseId: z.uuid(),
  shippingAddress: z.string().nullish(),
  billingAddress: z.string().nullish(),
  shippingAddressId: z.string().uuid().nullish(),
  addressLine: z.string().nullish(),
  barangay: z.string().nullish(),
  barangayCode: z.string().nullish(),
  cityMunicipality: z.string().nullish(),
  cityMunicipalityCode: z.string().nullish(),
  cityCode: z.string().nullish(),
  province: z.string().nullish(),
  provinceCode: z.string().nullish(),
  postalCode: z.string().nullish(),
  vat: z.coerce.boolean().optional().default(true),
  customerEmail: z.preprocess(
    (val) => (val === '' || val === null ? undefined : val),
    z.email().optional()
  ),
  customerPhone: optionalPhoneValidator,
  shippingMethod: z.enum(DeliveryMethod),
  deliveryCharge: z.coerce.number().min(0).optional().default(0),
  socials: z.array(CustomerSocialCreateRequestSchema).nullish(),
  couponId: z.coerce.number().positive().nullish(),
  items: z.array(z.object({
    variationId: z.coerce.number().positive(),
    quantity: z.coerce.number().positive(),
    supply: z.enum(SupplyType).optional().default(SupplyType.GOOD),
    customPrice: z.coerce.number().min(0).optional(),
    discountPrice: z.coerce.number().min(0).optional(),
  })).min(1),
})

export type QuotationCreateRequest = z.infer<typeof QuotationCreateRequestSchema>
