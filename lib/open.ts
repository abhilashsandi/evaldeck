import path from 'node:path';
import { fileRunRepo, prismaRunRepo, type RunRepo } from './repo';
import { pgvectorIndex, type VectorIndex } from './vector';

/** File store by default; Postgres (Prisma + pgvector) when DATABASE_URL is set. */
export async function openRepo(root: string): Promise<{ repo: RunRepo; index?: VectorIndex; close: () => Promise<void> }> {
  if (!process.env.DATABASE_URL) {
    return { repo: fileRunRepo({ seedDir: path.join(/*turbopackIgnore: true*/ root, 'fixtures/runs'), dataDir: path.join(/*turbopackIgnore: true*/ root, process.env.RUNS_DIR ?? '.data/runs') }), close: async () => {} };
  }
  const { PrismaClient } = await import('./generated/prisma/client');
  const { PrismaPg } = await import('@prisma/adapter-pg');
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
  const sql = { query: <T>(text: string, params: unknown[]) => prisma.$queryRawUnsafe<T[]>(text, ...params) };
  return { repo: prismaRunRepo(prisma), index: pgvectorIndex(sql), close: () => prisma.$disconnect() };
}
