/** Regenerates the two demo runs in fixtures/runs so the UI has something to compare without a key or a database. */
import { writeFile } from 'node:fs/promises';
import { hashingEmbedder } from '../lib/embed';
import { loadCorpus, loadSuite } from '../lib/fs-data';
import { extractiveGenerator, heuristicJudge } from '../lib/pipeline';
import { runSuite } from '../lib/runner';

const root = new URL('..', import.meta.url).pathname;
const suite = await loadSuite(`${root}evals/handbook.suite.json`);
const docs = await loadCorpus(`${root}fixtures/corpus`);
let t = 0;
const deps = { embedder: hashingEmbedder(256), generator: extractiveGenerator(), judge: heuristicJudge(), clock: () => (t += 37) };

const seeds = [
  { id: 'run_baseline', createdAt: '2026-12-01T15:00:00.000Z', config: { label: 'baseline', k: 4, chunkSize: 60, promptVersion: 'v1' } },
  { id: 'run_small-chunks', createdAt: '2026-12-02T15:00:00.000Z', config: { label: 'k=1, small chunks', k: 1, chunkSize: 25, promptVersion: 'v1' } },
];
for (const s of seeds) {
  const run = await runSuite(suite, docs, s.config, { ...deps, newId: () => s.id });
  run.createdAt = s.createdAt;
  await writeFile(`${root}fixtures/runs/${s.id}.json`, JSON.stringify(run, null, 2) + '\n');
  console.log(s.id, run.summary);
}
