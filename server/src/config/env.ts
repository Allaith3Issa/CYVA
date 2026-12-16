import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { z } from 'zod';

// Both src/config and dist/config are two levels below the package root.
const serverDirectory = fileURLToPath(new URL('../../', import.meta.url));

dotenv.config({ path: resolve(serverDirectory, '.env'), quiet: true });

const serverEnvironmentSchema = z.object({
  PORT: z
    .string()
    .regex(/^\d{1,5}$/)
    .transform(Number)
    .pipe(z.number().int().min(1).max(65535))
    .default(3001),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
});

const databaseUrlSchema = z.string().regex(/^file:[^?#\r\n]+$/);

const geminiEnvironmentSchema = z.object({
  GEMINI_API_KEY: z.string().trim().min(1),
  GEMINI_MODEL: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9._-]+$/)
    .default('gemini-3.1-flash-lite'),
});

export function readGeminiEnvironment() {
  return geminiEnvironmentSchema.safeParse({
    GEMINI_API_KEY: process.env.GEMINI_API_KEY,
    GEMINI_MODEL: process.env.GEMINI_MODEL?.trim() || undefined,
  });
}

export function readServerEnvironment() {
  return serverEnvironmentSchema.safeParse(process.env);
}

export function getDatabaseUrl(): string {
  const result = databaseUrlSchema.safeParse(process.env.DATABASE_URL);
  const message = 'DATABASE_URL must be a SQLite file URL, for example file:./prisma/dev.db.';

  if (!result.success || !result.data.slice('file:'.length).trim()) {
    throw new Error(message);
  }

  if (result.data === 'file::memory:') {
    return result.data;
  }

  // Both SQLite connectors interpret the value after file: as a filesystem path.
  try {
    const path = result.data.startsWith('file://')
      ? fileURLToPath(result.data)
      : resolve(serverDirectory, result.data.slice('file:'.length));

    return `file:${path}`;
  } catch {
    throw new Error(message);
  }
}
