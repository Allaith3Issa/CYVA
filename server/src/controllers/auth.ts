import type { RequestHandler } from 'express';
import { cookieName, cookieOptions, loginCookie, publicUser, secret } from '../middleware/auth.js';
import { credentials, registration } from '../schemas/auth.js';
import bcrypt from 'bcrypt';
import { getPrisma } from '../prisma.js';
import { HttpError } from '../http.js';

export const register: RequestHandler = async (request, response) => {
  const { password: plain, ...input } = registration.parse(request.body);
  secret();
  const user = await getPrisma().user.create({
    data: { ...input, passwordHash: await bcrypt.hash(plain, 10) },
    select: publicUser,
  });
  loginCookie(request, response, user.id);
  response.status(201).json({ user });
};

export function login(role: 'CUSTOMER' | 'ADMIN'): RequestHandler {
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

export const getCurrentUser: RequestHandler = (_request, response) => {
  response.json({ user: response.locals.user });
};

export const logout: RequestHandler = (request, response) => {
  response.clearCookie(cookieName, cookieOptions(request));
  response.status(204).end();
};
