import { rateLimit } from 'express-rate-limit';
import { actor, HttpError } from '../http.js';
import { assistantLimit } from '../services/gemini.js';

export function authRateLimit(limit: number, windowMs: number, skipSuccessfulRequests = false) {
  return rateLimit({
    limit,
    windowMs,
    skipSuccessfulRequests,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_request, _response, next) =>
      next(new HttpError(429, 'RATE_LIMITED', 'Try again later.')),
  });
}

export const assistantRateLimit = rateLimit({
  windowMs: 60000,
  limit: assistantLimit.customerPerMinute,
  keyGenerator: (_request, response) => String(actor(response)),
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: (_request, _response, next) =>
    next(new HttpError(429, 'RATE_LIMITED', 'Try again later.')),
});
