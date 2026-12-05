/**
 * Runs the handbook suite and saves the run.
 *
 *   npm run eval -- --label baseline --k 4 --chunk 60            # offline: extractive generator + heuristic judge
 *   npm run eval -- --label claude --mode claude                 # Claude generator + Claude judge (needs credentials)
 *   npm run eval -- --label pr-123 --base run_baseline           # also diff against a run; exits 1 on regressions
 *
 * With DATABASE_URL set, chunks go to pgvector and runs to Postgres through Prisma.
 */
import { parseArgs } from 'node:util';
import { claudeGenerator, claudeJudge } from '../lib/claude';
import { diffRuns, gate } from '../lib/diff';
import { hashingEmbedder } from '../lib/embed';
import { loadCorpus, loadSuite } from '../lib/fs-data';
import { extractiveGenerator, heuristicJudge } from '../lib/pipeline';
import { runSuite } from '../lib/runner';
import { openRepo } from '../lib/open';

const { values } = parseArgs({
  options: {
    label: { type: 'string', default: 'local' },
    k: { type: 'string', default: '4' },
    chunk: { type: 'string', default: '60' },
    mode: { type: 'string', default: 'offline' },
    base: { type: 'string' },
    tolerance: { type: 'string', default: '0' },
  },
});

const root = new URL('..', import.meta.url).pathname;
const { repo, index, close } = await openRepo(root);
try {
  const live = values.mode === 'claude';
  const run = await runSuite(
    await loadSuite(`${root}evals/handbook.suite.json`),
    await loadCorpus(`${root}fixtures/corpus`),
    { label: values.label!, k: Number(values.k), chunkSize: Number(values.chunk), promptVersion: 'v1' },
    {
      embedder: hashingEmbedder(256),
      generator: live ? claudeGenerator() : extractiveGenerator(),
      judge: live ? claudeJudge() : heuristicJudge(),
      index,
      concurrency: live ? 4 : 8,
      newId: () => `run_${values.label!.toLowerCase().replace(/[^a-z0-9]+/g, '-')}_${Date.now().toString(36)}`,
    },
  );
  await repo.save(run);
  const s = run.summary;
  console.log(`${run.id}: ${s.passed}/${s.cases} passed, recall ${s.meanRecall}, correctness ${s.meanCorrectness}`);
  if (values.base) {
    const base = await repo.get(values.base);
    if (!base) throw new Error(`No run ${values.base}`);
    const result = gate(diffRuns(base, run), Number(values.tolerance));
    console.log(result.ok ? 'No regressions.' : `Regressions:\n- ${result.reasons.join('\n- ')}`);
    if (!result.ok) process.exitCode = 1;
  }
} finally {
  await close();
}
