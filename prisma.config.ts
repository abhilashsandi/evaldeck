import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  // Only `migrate` needs a real database. `generate` runs without one.
  datasource: { url: process.env.DATABASE_URL ?? 'postgresql://localhost:5432/evaldeck' },
});
