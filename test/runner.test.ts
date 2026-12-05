import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { diffRuns, gate } from '../lib/diff';
import { hashingEmbedder } from '../lib/embed';
import { loadCorpus, loadSuite } from '../lib/fs-data';
import { extractiveGenerator, heuristicJudge } from '../lib/pipeline';
import { runSuite } from '../lib/runner';
import type { Run } from '../lib/types';

const root = new URL('..', import.meta.url).pathname;
const deps = () => {
  let t = 0;
  return { embedder: hashingEmbedder(256), generator: extractiveGenerator(), judge: heuristicJudge(), clock: () => (t += 37) };
};

describe('runSuite', async () => {
  const suite = await loadSuite(`${root}evals/handbook.suite.json`);
  const docs = await loadCorpus(`${root}fixtures/corpus`);

  it('runs every case and records metrics and the judge verdict', async () => {
    const run = await runSuite(suite, docs, { label: 't', k: 4, chunkSize: 60, promptVersion: 'v1' }, { ...deps(), newId: () => 'run_t' });
    expect(run.results).toHaveLength(suite.cases.length);
    expect(run.config).toMatchObject({ generator: 'extractive', judge: 'heuristic', k: 4 });
    const parental = run.results.find((r) => r.caseId === 'parental-leave')!;
    expect(parental).toMatchObject({ passed: true, cited: ['benefits'] });
    expect(parental.retrieved).toHaveLength(4);
    expect(run.summary.passRate).toBeGreaterThan(0.5);
  });

  it('is deterministic, so the committed demo runs can be regenerated', async () => {
    for (const file of readdirSync(`${root}fixtures/runs`)) {
      const saved = JSON.parse(readFileSync(`${root}fixtures/runs/${file}`, 'utf8')) as Run;
      const { label, k, chunkSize, promptVersion } = saved.config;
      const fresh = await runSuite(suite, docs, { label, k, chunkSize, promptVersion }, { ...deps(), newId: () => saved.id });
      expect(fresh.results.map((r) => [r.caseId, r.passed, r.answer])).toEqual(saved.results.map((r) => [r.caseId, r.passed, r.answer]));
    }
  });

  it('smaller k and chunks regress the suite, and the gate catches it', async () => {
    const read = (id: string) => JSON.parse(readFileSync(`${root}fixtures/runs/${id}.json`, 'utf8')) as Run;
    const diff = diffRuns(read('run_baseline'), read('run_small-chunks'));
    expect(diff.counts.regressed).toBeGreaterThan(0);
    expect(diff.configChanges.map((c) => c.key)).toEqual(expect.arrayContaining(['label', 'k', 'chunkSize']));
    expect(gate(diff).ok).toBe(false);
    expect(gate(diffRuns(read('run_baseline'), read('run_baseline'))).ok).toBe(true);
  });
});
