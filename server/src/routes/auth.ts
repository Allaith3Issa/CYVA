import { Router } from 'express';
import { register, login, getCurrentUser, logout } from '../controllers/auth.js';
import { requireUser } from '../middleware/auth.js';
import { authRateLimit } from '../middleware/rateLimits.js';

export const authRouter = Router();

authRouter.post('/register', authRateLimit(5, 3600000), register);

authRouter.post('/login', authRateLimit(10, 900000, true), login('CUSTOMER'));

authRouter.post('/admin/login', authRateLimit(5, 900000, true), login('ADMIN'));

authRouter.get('/me', requireUser, getCurrentUser);

authRouter.post('/logout', logout);
