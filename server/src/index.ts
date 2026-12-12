import { app } from './app.js';
import { readServerEnvironment } from './config/env.js';
import { disconnectPrisma } from './prisma.js';

const environment = readServerEnvironment();

if (!environment.success) {
  const invalidVariables = environment.error.issues.map((issue) => issue.path.join('.'));

  console.error(
    `Invalid environment configuration (${invalidVariables.join(', ')}).`,
    'PORT must be an integer from 1 to 65535. NODE_ENV must be development, production, or test.',
  );
  process.exitCode = 1;
} else {
  const { PORT, NODE_ENV } = environment.data;
  const server = app.listen(PORT, (error?: Error) => {
    if (error) {
      console.error(`CYVA API could not listen on port ${PORT}.`);
      process.exitCode = 1;
      return;
    }

    console.log(`CYVA API listening at http://localhost:${PORT} (${NODE_ENV}).`);

    function stopServer(): void {
      server.close();
    }

    process.once('SIGINT', stopServer);
    process.once('SIGTERM', stopServer);
    server.once('close', () => {
      process.off('SIGINT', stopServer);
      process.off('SIGTERM', stopServer);
      void disconnectPrisma().catch(() => {
        console.error('CYVA API could not disconnect Prisma cleanly.');
        process.exitCode = 1;
      });
    });
  });
}
