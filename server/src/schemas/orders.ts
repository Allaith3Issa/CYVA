import { z } from 'zod';
import { identifier, pageQuery } from './common.js';

const statuses = z.enum(['CONFIRMED', 'COMPLETED', 'CANCELLED']);

export const orderQuery = pageQuery().extend({
  status: statuses.optional(),
  customerId: identifier.optional(),
  search: z.string().trim().max(120).optional(),
  sort: z.enum(['newest', 'oldest']).default('newest'),
});

export const checkoutKeyInput = z.uuid();
export const updateOrderStatusInput = z.object({ status: z.enum(['COMPLETED', 'CANCELLED']) });
export type UpdateOrderStatus = z.infer<typeof updateOrderStatusInput>['status'];
