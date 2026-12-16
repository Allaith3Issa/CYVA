import type { RequestHandler } from 'express';
import { readGeminiEnvironment } from '../config/env.js';
import { actor, HttpError } from '../http.js';
import { chatInput } from '../schemas/assistant.js';
import { chat } from '../services/assistant.js';
import { assistantLimit } from '../services/gemini.js';

const arabic = /[\u0600-\u06ff]/u;

const concurrent = new Set<number>();

export const chatWithAssistant: RequestHandler = async (request, response) => {
  const input = chatInput.parse(request.body);
  const id = actor(response);
  if (concurrent.has(id))
    throw new HttpError(429, 'ASSISTANT_BUSY', 'Wait for the current recommendation.');
  const env = readGeminiEnvironment();
  if (!env.success)
    throw new HttpError(503, 'ASSISTANT_UNAVAILABLE', 'The assistant is temporarily unavailable.');
  concurrent.add(id);
  const signal = AbortSignal.timeout(assistantLimit.deadlineMs);
  const timeoutError = new HttpError(
    503,
    'ASSISTANT_TIMEOUT',
    arabic.test(input.message)
      ? 'انتهت مهلة المساعد. جرّب مرة تانية.'
      : 'The assistant timed out. Try again.',
  );
  let onTimeout: () => void = () => {};
  const deadline = new Promise<never>((_resolve, reject) => {
    onTimeout = () => reject(timeoutError);
    signal.addEventListener('abort', onTimeout, { once: true });
  });
  const work = chat(input, env.data.GEMINI_API_KEY, env.data.GEMINI_MODEL, signal).finally(() => {
    concurrent.delete(id);
  });
  try {
    response.json(await Promise.race([work, deadline]));
  } catch (error) {
    throw signal.aborted ? timeoutError : error;
  } finally {
    signal.removeEventListener('abort', onTimeout);
  }
};
