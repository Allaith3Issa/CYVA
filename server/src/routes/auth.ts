import { Router, type Request, type RequestHandler, type Response } from 'express';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { getPrisma } from '../prisma.js';
import { HttpError } from '../http.js';

export const publicUser = {
  id: true,
  fullName: true,
  email: true,
  role: true,
  createdAt: true,
} as const;
export const emailAddress = z.string().trim().toLowerCase().pipe(z.email().max(254));
export const password = z
  .string()
  .min(8)
  .refine((value) => Buffer.byteLength(value) <= 72, 'Password exceeds 72 bytes.');
const credentials = z.object({
  email: emailAddress,
  password: z
    .string()
    .min(1)
    .refine((value) => Buffer.byteLength(value) <= 72),
});
const registration = credentials.extend({ fullName: z.string().trim().min(2).max(100), password });
const cookieName = 'cyva_access_token';
const ttl = 24 * 60 * 60 * 1000;

function secret() {
  const value = process.env.JWT_SECRET;
  if (!value || Buffer.byteLength(value) < 32)
    throw new HttpError(503, 'AUTH_UNAVAILABLE', 'Authentication is not configured.');
  return value;
}

function cookieOptions(request: Request) {
  return { httpOnly: true, sameSite: 'strict' as const, path: '/api', secure: request.secure };
}

function loginCookie(request: Request, response: Response, id: number) {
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

function limiter(limit: number, windowMs: number, skipSuccessfulRequests = false) {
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

export const authRouter = Router();
authRouter.post('/register', limiter(5, 3600000), async (request, response) => {
  const { password: plain, ...input } = registration.parse(request.body);
  secret();
  const user = await getPrisma().user.create({
    data: { ...input, passwordHash: await bcrypt.hash(plain, 10) },
    select: publicUser,
  });
  loginCookie(request, response, user.id);
  response.status(201).json({ user });
});

function login(role: 'CUSTOMER' | 'ADMIN'): RequestHandler {
  return async (request, response) => {
    const { email, password: plain } = credentials.parse(request.body);
    const record = await getPrisma().user.findUnique({ where: { email } });
    const correct = await bcrypt.compare(
      plain,
      record?.passwordHash ?? '$2b$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy',
    );
    if (!record || record.role !== role || !correct)
      throw new HttpError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
    loginCookie(request, response, record.id);
    const { id, fullName, createdAt } = record;
    response.json({ user: { id, fullName, email, role, createdAt } });
  };
}
authRouter.post('/login', limiter(10, 900000, true), login('CUSTOMER'));
authRouter.post('/admin/login', limiter(5, 900000, true), login('ADMIN'));
authRouter.get('/me', requireUser, (_request, response) => {
  response.json({ user: response.locals.user });
});
authRouter.post('/logout', (request, response) => {
  response.clearCookie(cookieName, cookieOptions(request));
  response.status(204).end();
});
