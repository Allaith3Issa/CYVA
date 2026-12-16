import type { RequestHandler } from 'express';
import { HttpError } from '../http.js';

export const requireSameOrigin: RequestHandler = (request, _response, next) => {
  if (['GET', 'HEAD', 'OPTIONS'].includes(request.method)) return next();
  const origin = request.get('origin') ?? request.get('referer');
  const expected = process.env.APP_ORIGIN || request.protocol + '://' + request.get('host');
  if (
    origin &&
    URL.canParse(origin) &&
    URL.canParse(expected) &&
    new URL(origin).origin === new URL(expected).origin
  )
    return next();
  throw new HttpError(403, 'ORIGIN_REJECTED', 'The request origin is not allowed.');
};
