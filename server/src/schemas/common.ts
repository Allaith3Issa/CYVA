import { z } from 'zod';

export const identifier = z.coerce.number().int().min(1).max(2147483647);

export const money = z.number().int().positive().max(10000000);

export const quantity = z.number().int().min(1).max(100);

export const pageQuery = (size = 10, max = 20) =>
  z.object({
    page: z.coerce.number().int().min(1).max(1000000).default(1),
    limit: z.coerce.number().int().min(1).max(max).default(size),
  });
