import { z } from 'zod';

export const emailAddress = z.string().trim().toLowerCase().pipe(z.email().max(254));

export const password = z
  .string()
  .min(8)
  .refine((value) => Buffer.byteLength(value) <= 72, 'Password exceeds 72 bytes.');

export const credentials = z.object({
  email: emailAddress,
  password: z
    .string()
    .min(1)
    .refine((value) => Buffer.byteLength(value) <= 72),
});

export const registration = credentials.extend({
  fullName: z.string().trim().min(2).max(100),
  password,
});
