import { defineConfig } from 'prisma/config';
import { getMigrationDatabaseUrl } from './src/config/database.config';
import { loadEnvironment } from './src/config/environment';

loadEnvironment();

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations', seed: 'node prisma/seed.ts' },
  datasource: {
    url: getMigrationDatabaseUrl(),
  },
});
