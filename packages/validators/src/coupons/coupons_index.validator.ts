import { z } from 'zod';
import { CouponType } from '@pentacore/models';

export const CouponIndexSchema = z
  .object({
    query: z.string().max(100, 'Search query is too long').optional(),
    page: z.coerce.number().positive().optional().default(1),
    page_size: z.coerce.number().positive().optional().default(20),
    type: z.enum(CouponType).optional(),
    status: z
      .union([
        z.enum(['ACTIVE', 'INACTIVE']),
        z.array(z.enum(['ACTIVE', 'INACTIVE'])),
      ])
      .optional(),
    isPrivate: z
      .union([z.literal('true'), z.literal('false')])
      .transform((v) => v === 'true')
      .optional(),
  })
  .transform((data) => ({
    query: data.query,
    page: data.page,
    pageSize: data.page_size,
    type: data.type,
    status: data.status,
    isPrivate: data.isPrivate,
  }));

export type CouponIndexRequest = z.infer<typeof CouponIndexSchema>;
