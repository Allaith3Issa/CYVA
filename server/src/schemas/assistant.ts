import { z } from 'zod';

export const chatInput = z.object({
  message: z.string().trim().min(1).max(1000),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().trim().min(1).max(1000),
      }),
    )
    .max(12)
    .default([]),
  budget: z.number().int().positive().max(2147483647).nullable().optional(),
  budgetMode: z.enum(['combined', 'per-item']).optional(),
});

export type ChatInput = z.infer<typeof chatInput>;
