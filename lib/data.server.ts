import 'server-only';
import { cacheLife, cacheTag } from 'next/cache';
import { diffRuns } from './diff';
import { openRepo } from './open';
import type { RunRepo } from './repo';

let opened: ReturnType<typeof openRepo> | null = null;
export const store = () => (opened ??= openRepo(process.cwd()));
const repo = async (): Promise<RunRepo> => (await store()).repo;

// Runs never change after they are saved, so reads are cached. The UI's action invalidates the 'runs' tag at once; runs added by the CLI show up within minutes.
export async function listRuns() {
  'use cache';
  cacheTag('runs');
  cacheLife('minutes');
  return (await repo()).list();
}

export async function getRun(id: string) {
  'use cache';
  cacheTag('runs', `run:${id}`);
  cacheLife('days');
  return (await repo()).get(id);
}

export async function getDiff(baseId: string, headId: string) {
  'use cache';
  cacheTag('runs', `run:${baseId}`, `run:${headId}`);
  cacheLife('days');
  const [base, head] = await Promise.all([getRun(baseId), getRun(headId)]);
  return base && head ? diffRuns(base, head) : null;
}
