import type { Request, RequestHandler, Response } from 'express';
import jwt from 'jsonwebtoken';
import { getPrisma } from '../prisma.js';
import { HttpError } from '../http.js';

export const publicUser = {
  id: true,
  fullName: true,
  email: true,
  role: true,
  createdAt: true,
} as const;

export const cookieName = 'cyva_access_token';

const ttl = 24 * 60 * 60 * 1000;

export function secret() {
  const value = process.env.JWT_SECRET;
  if (!value || Buffer.byteLength(value) < 32)
    throw new HttpError(503, 'AUTH_UNAVAILABLE', 'Authentication is not configured.');
  return value;
}

export function cookieOptions(request: Request) {
  return { httpOnly: true, sameSite: 'strict' as const, path: '/api', secure: request.secure };
}

export function loginCookie(request: Request, response: Response, id: number) {
  response.cookie(
    cookieName,
    jwt.sign({}, secret(), { subject: String(id), algorithm: 'HS256', expiresIn: '24h' }),
    { ...cookieOptions(request), maxAge: ttl },
  );
}

export const requireUser: RequestHandler = async (request, response, next) => {
  const token = request.headers.cookie
    ?.split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(cookieName + '='))
    ?.slice(cookieName.length + 1);
  if (!token) throw new HttpError(401, 'UNAUTHENTICATED', 'Sign in to continue.');
  const key = secret();
  let payload: string | jwt.JwtPayload;
  try {
    payload = jwt.verify(token, key, { algorithms: ['HS256'] });
  } catch {
    throw new HttpError(401, 'UNAUTHENTICATED', 'Sign in to continue.');
  }
  const id =
    typeof payload === 'object' && typeof payload.sub === 'string' && /^\d+$/.test(payload.sub)
      ? Number(payload.sub)
      : 0;
  if (!Number.isSafeInteger(id) || id < 1 || id > 2147483647)
    throw new HttpError(401, 'UNAUTHENTICATED', 'Sign in to continue.');
  const user = await getPrisma().user.findUnique({ where: { id }, select: publicUser });
  if (!user) throw new HttpError(401, 'UNAUTHENTICATED', 'Sign in to continue.');
  response.locals.user = user;
  next();
};

export function requireRole(role: 'CUSTOMER' | 'ADMIN'): RequestHandler {
  return (_request, response, next) => {
    if (response.locals.user?.role !== role)
      throw new HttpError(403, 'FORBIDDEN', 'Access denied.');
    next();
  };
}
