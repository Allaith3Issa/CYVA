import { defineConfig } from 'prisma/config';
import { getDatabaseUrl } from './src/config/env.ts';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  datasource: { url: getDatabaseUrl() },
});
