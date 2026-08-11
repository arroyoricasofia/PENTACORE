import { z } from 'zod';
import { RefundRequestStatus, RefundType } from '@pentacore/models';

export const RefundRequestIndexSchema = z.object({
  page: z.coerce.number().positive().default(1),
  orderId: z.string().uuid().optional(),
  customerId: z.string().uuid().optional(),
  status: z
    .union([z.enum(RefundRequestStatus), z.array(z.enum(RefundRequestStatus))])
    .optional(),
  type: z.enum(RefundType).optional(),
  from: z.string().optional(),
  to: z.string().optional(),
  query: z.string().max(100, 'Search query is too long').optional(),
});

export type RefundRequestIndexRequest = z.infer<
  typeof RefundRequestIndexSchema
>;
