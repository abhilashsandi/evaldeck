import { describe, expect, it } from 'vitest';
import { diffRuns, gate } from '../lib/diff';
import { summarize } from '../lib/metrics';
import type { CaseResult, Run } from '../lib/types';

const result = (caseId: string, passed: boolean, docs: string[], correctness = passed ? 5 : 2): CaseResult => ({
  caseId,
  question: `q ${caseId}`,
  tags: [],
  answer: '',
  cited: [],
  retrieved: docs.map((d) => ({ chunkId: `${d}#0`, docId: d, score: 1, text: '' })),
  metrics: { recallAtK: passed ? 1 : 0, citationPrecision: 1, factCoverage: passed ? 1 : 0 },
  judge: { correctness, faithfulness: 5, missing_facts: [], verdict: passed ? 'pass' : 'fail', reason: '' },
  passed,
  latencyMs: 10,
});
const run = (id: string, k: number, results: CaseResult[]): Run => ({
  id,
  createdAt: '2026-12-01T00:00:00.000Z',
  suite: 's',
  config: { label: id, k, chunkSize: 60, generator: 'g', judge: 'j', promptVersion: 'v1' },
  summary: summarize(results),
  results,
});

describe('diffRuns', () => {
  const base = run('a', 4, [result('one', true, ['pto']), result('two', false, ['pto']), result('three', true, ['x']), result('gone', true, [])]);
  const head = run('b', 2, [result('one', false, ['security']), result('two', true, ['pto']), result('three', true, ['x']), result('new', false, [])]);
  const diff = diffRuns(base, head);

  it('classifies every case and lists regressions first', () => {
    expect(diff.cases.map((c) => [c.caseId, c.status])).toEqual([
      ['one', 'regressed'],
      ['two', 'fixed'],
      ['new', 'added'],
      ['gone', 'removed'],
      ['three', 'still-passing'],
    ]);
    expect(diff.counts).toMatchObject({ regressed: 1, fixed: 1, added: 1, removed: 1, 'still-passing': 1, 'still-failing': 0 });
  });

  it('flags retrieval changes and metric deltas', () => {
    const one = diff.cases[0]!;
    expect(one.retrievalChanged).toBe(true);
    expect(one.recallDelta).toBe(-1);
    expect(one.correctnessDelta).toBe(-3);
    expect(diff.cases.find((c) => c.caseId === 'two')!.retrievalChanged).toBe(false);
  });

  it('reports config changes and summary deltas', () => {
    expect(diff.configChanges).toEqual([
      { key: 'label', base: 'a', head: 'b' },
      { key: 'k', base: '4', head: '2' },
    ]);
    expect(diff.summary.passRate).toEqual({ base: 0.75, head: 0.5, delta: -0.25 });
  });

  it('gates on regressions and on pass-rate drops beyond the tolerance', () => {
    expect(gate(diff).reasons).toEqual(['1 case(s) regressed: one', 'pass rate fell from 0.75 to 0.5']);
    const noRegress = diffRuns(base, run('c', 4, base.results.slice(0, 3)));
    expect(gate(noRegress, 0.5).ok).toBe(true);
  });
});
