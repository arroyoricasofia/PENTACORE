import { z } from 'zod';

export const CustomerOrderCreateRequestSchema = z.object({});

export type CustomerOrderCreateRequest = z.infer<
  typeof CustomerOrderCreateRequestSchema
>;
