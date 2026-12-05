import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { PrismaClient, Prisma } from './generated/prisma/client';
import type { CaseResult, Run, RunConfig, RunSummary } from './types';

export type RunListItem = Pick<Run, 'id' | 'createdAt' | 'suite' | 'config' | 'summary'>;

export type RunRepo = {
  list: () => Promise<RunListItem[]>;
  get: (id: string) => Promise<Run | null>;
  save: (run: Run) => Promise<void>;
};

export const RUN_ID = /^[a-z0-9_-]{1,64}$/;
const byNewest = (a: RunListItem, b: RunListItem) => b.createdAt.localeCompare(a.createdAt);
const listItem = ({ id, createdAt, suite, config, summary }: Run): RunListItem => ({ id, createdAt, suite, config, summary });

/** Runs as JSON files. Seed runs ship in `fixtures/runs`; new runs go to `dataDir`. Used when DATABASE_URL is not set. */
export function fileRunRepo(opts: { seedDir: string; dataDir: string }): RunRepo {
  const dirs = [opts.seedDir, opts.dataDir];
  async function readAll(): Promise<Run[]> {
    const runs: Run[] = [];
    for (const dir of dirs) {
      let files: string[] = [];
      try {
        files = (await readdir(/*turbopackIgnore: true*/ dir)).filter((f) => f.endsWith('.json'));
      } catch {
        continue;
      }
      for (const f of files) runs.push(JSON.parse(await readFile(/*turbopackIgnore: true*/ path.join(dir, f), 'utf8')) as Run);
    }
    return runs;
  }
  return {
    async list() {
      return (await readAll()).map(listItem).sort(byNewest);
    },
    async get(id) {
      if (!RUN_ID.test(id)) return null;
      for (const dir of dirs) {
        try {
          return JSON.parse(await readFile(/*turbopackIgnore: true*/ path.join(dir, `${id}.json`), 'utf8')) as Run;
        } catch {
          // not in this folder
        }
      }
      return null;
    },
    async save(run) {
      if (!RUN_ID.test(run.id)) throw new Error('Invalid run id');
      await mkdir(/*turbopackIgnore: true*/ opts.dataDir, { recursive: true });
      await writeFile(/*turbopackIgnore: true*/ path.join(opts.dataDir, `${run.id}.json`), JSON.stringify(run, null, 2));
    },
  };
}

type Db = Pick<PrismaClient, 'run' | '$transaction'>;

/** Runs in Postgres through Prisma. Case results are rows so they can be queried across runs. */
export function prismaRunRepo(db: Db): RunRepo {
  const toItem = (r: { id: string; createdAt: Date; suite: string; config: Prisma.JsonValue; summary: Prisma.JsonValue }): RunListItem => ({
    id: r.id,
    createdAt: r.createdAt.toISOString(),
    suite: r.suite,
    config: r.config as RunConfig,
    summary: r.summary as RunSummary,
  });
  return {
    async list() {
      const rows = await db.run.findMany({ orderBy: { createdAt: 'desc' }, take: 200 });
      return rows.map(toItem);
    },
    async get(id) {
      if (!RUN_ID.test(id)) return null;
      const row = await db.run.findUnique({ where: { id }, include: { results: { orderBy: { position: 'asc' } } } });
      if (!row) return null;
      return { ...toItem(row), results: row.results.map((r) => r.data as CaseResult) };
    },
    async save(run) {
      await db.$transaction([
        db.run.create({
          data: {
            id: run.id,
            createdAt: new Date(run.createdAt),
            suite: run.suite,
            label: run.config.label,
            config: run.config as unknown as Prisma.InputJsonValue,
            summary: run.summary as unknown as Prisma.InputJsonValue,
            results: {
              create: run.results.map((r, position) => ({ caseId: r.caseId, position, passed: r.passed, data: r as unknown as Prisma.InputJsonValue })),
            },
          },
        }),
      ]);
    },
  };
}
