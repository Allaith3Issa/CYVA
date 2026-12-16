import { z } from 'zod';

export const categoryInput = z.object({
  name: z.string().trim().min(2).max(60),
  description: z.string().trim().max(500).nullable().optional(),
  removeImage: z.boolean().optional(),
});
