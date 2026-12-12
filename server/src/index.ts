import dotenv from 'dotenv';
import { z } from 'zod';
import { app } from './app.js';

const environmentSchema = z.object({
  PORT: z
    .string()
    .regex(/^\d{1,5}$/)
    .transform(Number)
    .pipe(z.number().int().min(1).max(65535))
    .default(3001),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
});

dotenv.config({ quiet: true });

const environment = environmentSchema.safeParse(process.env);

if (!environment.success) {
  const invalidVariables = environment.error.issues.map((issue) => issue.path.join('.'));

  console.error(
    `Invalid environment configuration (${invalidVariables.join(', ')}).`,
    'PORT must be an integer from 1 to 65535. NODE_ENV must be development, production, or test.',
  );
  process.exitCode = 1;
} else {
  const { PORT, NODE_ENV } = environment.data;
  app.listen(PORT, (error?: Error) => {
    if (error) {
      console.error(`CYVA API could not listen on port ${PORT}.`);
      process.exitCode = 1;
      return;
    }

    console.log(`CYVA API listening at http://localhost:${PORT} (${NODE_ENV}).`);
  });
}
