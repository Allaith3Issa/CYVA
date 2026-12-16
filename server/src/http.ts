import type { Request, Response } from 'express';
import { z } from 'zod';
import { identifier } from './schemas/common.js';

export class HttpError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
  }
}

export function pagination(page: number, limit: number, total: number) {
  return { page, limit, total, totalPages: Math.ceil(total / limit) };
}
export function missing(message = 'Resource not found.'): never {
  throw new HttpError(404, 'NOT_FOUND', message);
}
export function conflict(message: string, details?: unknown): never {
  throw new HttpError(409, 'CONFLICT', message, details);
}
export function actor(response: Response): number {
  return identifier.parse(response.locals.user?.id);
}
export function body(request: Request): unknown {
  if (!request.is('multipart/form-data')) return request.body;
  return z
    .string()
    .transform((value, ctx): unknown => {
      try {
        return JSON.parse(value);
      } catch {
        ctx.addIssue({ code: 'custom', message: 'Invalid data JSON.' });
        return z.NEVER;
      }
    })
    .parse(request.body?.data);
}
