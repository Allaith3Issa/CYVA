import { Router } from 'express';
import { chatWithAssistant } from '../controllers/assistant.js';
import { assistantRateLimit } from '../middleware/rateLimits.js';

export const assistantRouter = Router();
assistantRouter.post('/chat', assistantRateLimit, chatWithAssistant);
