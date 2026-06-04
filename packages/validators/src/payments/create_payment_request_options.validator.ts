import { z } from 'zod'
import {
  EWalletChannelCode,
  OverTheCounterChannelCode,
  PaymentMethodType,
  PaymentMethodReusability,
  PaymentRequestCurrency,
} from '@pentacore/models'

const EWalletChannelPropertiesSchema = z.object({
  successReturnUrl: z.url().optional(),
  failureReturnUrl: z.url().optional(),
  cancelReturnUrl: z.url().optional(),
  mobileNumber: z.string().optional(),
  cashtag: z.string().optional(),
}).loose()

const EWalletParametersSchema = z.object({
  channelCode: z.enum(EWalletChannelCode),
  channelProperties: EWalletChannelPropertiesSchema.optional(),
}).loose()

const OverTheCounterParametersSchema = z.object({
  channelCode: z.enum(OverTheCounterChannelCode),
  channelProperties: z.object({
    customerName: z.string().min(1),
    paymentCode: z.string().optional(),
    expiresAt: z.iso.datetime().optional(),
  }).loose(),
  amount: z.number().positive().optional(),
  currency: z.string().optional(),
})

const VirtualAccountParametersSchema = z.object({
  channelCode: z.string(),
  channelProperties: z.object({
    customerName: z.string().min(1),
    expiresAt: z.iso.datetime().optional(),
    suggestedAmount: z.number().positive().optional(),
  }).loose(),
  amount: z.number().positive().optional(),
  currency: z.enum(PaymentRequestCurrency).optional(),
}).loose()

const QRCodeParametersSchema = z.object({
  channelCode: z.string().optional(),
  channelProperties: z.object({}).loose().optional(),
}).loose()

const CardParametersSchema = z.object({
  channelProperties: z.object({
    successReturnUrl: z.url().optional(),
    failureReturnUrl: z.url().optional(),
    cancelReturnUrl: z.url().optional(),
  }).loose(),
  cardInformation: z.object({}).loose().optional(),
}).loose()

const DirectDebitParametersSchema = z.object({
  channelCode: z.string(),
  channelProperties: z.object({}).loose(),
}).loose()

// ─── Top-level PaymentMethod schema ──────────────────────────────────────────

const PaymentMethodParametersSchema = z.object({
  type: z.enum(PaymentMethodType),
  reusability: z.enum(PaymentMethodReusability).default(PaymentMethodReusability.ONE_TIME_USE),
  description: z.string().nullable().optional(),
  referenceId: z.string().optional(),
  card: CardParametersSchema.nullable().optional(),
  directDebit: DirectDebitParametersSchema.nullable().optional(),
  ewallet: EWalletParametersSchema.nullable().optional(),
  overTheCounter: OverTheCounterParametersSchema.nullable().optional(),
  virtualAccount: VirtualAccountParametersSchema.nullable().optional(),
  qrCode: QRCodeParametersSchema.nullable().optional(),
})

// ─── Basket item schema ───────────────────────────────────────────────────────

const BasketItemSchema = z.object({
  name: z.string().min(1),
  category: z.string().min(1),
  currency: z.enum(PaymentRequestCurrency).default(PaymentRequestCurrency.PHP),
  quantity: z.number().int().positive(),
  price: z.number().positive(),
  referenceId: z.string().optional(),
  description: z.string().optional(),
  type: z.string().optional(),
  subCategory: z.string().optional(),
  url: z.url().optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
})

// ─── Main schema ─────────────────────────────────────────────────────────────

export const CreatePaymentRequestOptionsSchema = z.object({
  referenceId: z.string().min(1),
  amount: z.number().positive(),
  paymentMethod: PaymentMethodParametersSchema.optional(),
  paymentMethodId: z.string().optional(),
  customerId: z.string().nullable().optional(),
  description: z.string().optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
  items: z.array(BasketItemSchema).optional(),
  currency: z.enum(PaymentRequestCurrency).default(PaymentRequestCurrency.PHP),
})

export type CreatePaymentRequestOptions = z.infer<typeof CreatePaymentRequestOptionsSchema>
