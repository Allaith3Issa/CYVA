import { z } from 'zod';
import { pageQuery } from './common.js';

export const customerQuery = pageQuery().extend({
  search: z.string().trim().max(120).optional(),
  sort: z.enum(['newest', 'name', 'oldest', 'spending', 'orders']).default('newest'),
});
export const dashboardQuery = z.object({
  days: z.coerce
    .number()
    .pipe(z.union([z.literal(7), z.literal(30), z.literal(90)]))
    .default(7),
});
