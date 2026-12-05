import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { vector } from '@electric-sql/pglite-pgvector';
import { PrismaPGlite } from 'pglite-prisma-adapter';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { chunkDoc } from '../lib/corpus';
import { hashingEmbedder } from '../lib/embed';
import { loadCorpus } from '../lib/fs-data';
import { PrismaClient } from '../lib/generated/prisma/client';
import { fileRunRepo, prismaRunRepo, type RunRepo } from '../lib/repo';
import type { Run } from '../lib/types';
import { memoryIndex, pgvectorIndex, type Sql } from '../lib/vector';

const root = new URL('..', import.meta.url).pathname;
const seed = JSON.parse(readFileSync(`${root}fixtures/runs/run_baseline.json`, 'utf8')) as Run;

// Real Postgres with pgvector, in-process: the committed Prisma migration is applied as-is.
let pg: PGlite;
let prisma: PrismaClient;
beforeAll(async () => {
  pg = await PGlite.create({ extensions: { vector } });
  await pg.exec(readFileSync(`${root}prisma/migrations/0001_init/migration.sql`, 'utf8'));
  prisma = new PrismaClient({ adapter: new PrismaPGlite(pg) });
}, 30_000);
afterAll(async () => {
  await prisma?.$disconnect();
  await pg?.close();
});

describe('pgvector index', () => {
  it('returns the same top documents as the in-memory index', async () => {
    const sql: Sql = { query: async <T>(text: string, params: unknown[]) => (await pg.query<T>(text, params)).rows };
    const e = hashingEmbedder(256);
    const rows = (await loadCorpus(`${root}fixtures/corpus`)).flatMap((d) => chunkDoc(d, 60)).map((chunk) => ({ chunk, embedding: e.embed(chunk.text) }));
    const pgIndex = pgvectorIndex(sql);
    const mem = memoryIndex();
    await pgIndex.upsert(rows);
    await pgIndex.upsert(rows.slice(0, 2)); // upsert is idempotent
    await mem.upsert(rows);
    for (const q of ['How long is parental leave?', 'daily meal allowance when travelling', 'lost laptop']) {
      const a = await pgIndex.search(e.embed(q), 3);
      const b = await mem.search(e.embed(q), 3);
      expect(a.map((r) => r.chunkId)).toEqual(b.map((r) => r.chunkId));
      expect(a[0]!.score).toBeCloseTo(b[0]!.score, 4);
    }
    await pgIndex.clear();
    expect(await pgIndex.search(e.embed('anything'), 3)).toEqual([]);
    await pgIndex.upsert(rows);
    const [{ count }] = (await pg.query<{ count: number }>('SELECT count(*)::int AS count FROM "Chunk"')).rows as [{ count: number }];
    expect(count).toBe(rows.length);
  });
});

function repoContract(name: string, make: () => RunRepo) {
  describe(name, () => {
    it('saves, lists and reads back a run', async () => {
      const repo = make();
      await repo.save({ ...seed, id: 'run_contract' });
      const list = await repo.list();
      expect(list.map((r) => r.id)).toContain('run_contract');
      const got = await repo.get('run_contract');
      expect(got?.summary).toEqual(seed.summary);
      expect(got?.results.map((r) => r.caseId)).toEqual(seed.results.map((r) => r.caseId));
      expect(await repo.get('../../etc/passwd')).toBeNull();
      expect(await repo.get('missing')).toBeNull();
    });
  });
}

repoContract('prismaRunRepo (Postgres via Prisma)', () => prismaRunRepo(prisma));
repoContract('fileRunRepo', () => fileRunRepo({ seedDir: `${root}fixtures/runs`, dataDir: mkdtempSync(path.join(tmpdir(), 'evaldeck-')) }));
