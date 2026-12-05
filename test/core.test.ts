import { describe, expect, it } from 'vitest';
import { chunkDoc, titleOf } from '../lib/corpus';
import { cosine, hashingEmbedder, tokens } from '../lib/embed';
import { citationPrecision, factCoverage, median, recallAtK, summarize } from '../lib/metrics';
import type { CaseResult, Retrieved, SuiteCase } from '../lib/types';

const doc = { id: 'pto', title: 'Paid time off', body: '# Paid time off\n\none two three four five\n\nsix seven eight\n\nnine ten eleven twelve' };

describe('chunkDoc', () => {
  it('packs paragraphs up to the size and overlaps one paragraph', () => {
    const chunks = chunkDoc(doc, 8);
    expect(chunks.map((c) => c.id)).toEqual(['pto#0', 'pto#1']);
    expect(chunks[0]!.text).toBe('Paid time off. one two three four five\n\nsix seven eight');
    expect(chunks[1]!.text).toContain('six seven eight\n\nnine ten');
  });

  it('keeps one chunk when everything fits, and reads the title', () => {
    expect(chunkDoc(doc, 100)).toHaveLength(1);
    expect(titleOf(doc.body, 'x')).toBe('Paid time off');
    expect(titleOf('no heading', 'fallback')).toBe('fallback');
  });
});

describe('hashingEmbedder', () => {
  const e = hashingEmbedder(256);
  it('is deterministic and unit length', () => {
    const v = e.embed('Parental leave is 16 weeks');
    expect(v).toEqual(e.embed('Parental leave is 16 weeks'));
    expect(Math.hypot(...v)).toBeCloseTo(1, 6);
  });

  it('puts related text closer than unrelated text', () => {
    const q = e.embed('how long is parental leave');
    expect(cosine(q, e.embed('Parental leave is 16 weeks fully paid'))).toBeGreaterThan(cosine(q, e.embed('Meals are covered up to $75 a day')));
  });

  it('drops stop words and stems plurals', () => {
    expect(tokens('What are the expenses for flights?')).toEqual(['expens', 'flight']);
  });
});

describe('metrics', () => {
  const c: SuiteCase = { id: 'x', question: 'q', expected_facts: ['18 days', '$75'], expected_docs: ['pto', 'expenses'], tags: [] };
  const r = (docId: string): Retrieved => ({ chunkId: `${docId}#0`, docId, score: 1, text: '' });

  it('recall@k counts expected docs that were retrieved', () => {
    expect(recallAtK([r('pto'), r('security')], c.expected_docs)).toBe(0.5);
    expect(recallAtK([], [])).toBe(1);
  });

  it('citation precision rewards citing only expected docs', () => {
    expect(citationPrecision(['pto', 'security'], c.expected_docs)).toBe(0.5);
    expect(citationPrecision([], c.expected_docs)).toBe(0);
    expect(citationPrecision([], [])).toBe(1);
  });

  it('fact coverage normalizes case and punctuation, and handles abstentions', () => {
    expect(factCoverage('You get 18 Days. Meals: $75!', c)).toBe(1);
    expect(factCoverage('You get 18 days.', c)).toBe(0.5);
    const none = { ...c, expected_facts: [] };
    expect(factCoverage("The handbook doesn't cover that.", none)).toBe(1);
    expect(factCoverage('It is $42.', none)).toBe(0);
  });

  it('summarizes runs', () => {
    const base = { question: '', tags: [], answer: '', cited: [], retrieved: [], latencyMs: 0 };
    const judge = { correctness: 4, faithfulness: 5, missing_facts: [], verdict: 'pass' as const, reason: '' };
    const results: CaseResult[] = [
      { ...base, caseId: 'a', metrics: { recallAtK: 1, citationPrecision: 1, factCoverage: 1 }, judge, passed: true, latencyMs: 100 },
      { ...base, caseId: 'b', metrics: { recallAtK: 0, citationPrecision: 0, factCoverage: 0 }, judge: { ...judge, correctness: 2 }, passed: false, latencyMs: 300 },
    ];
    expect(summarize(results)).toMatchObject({ cases: 2, passed: 1, passRate: 0.5, meanRecall: 0.5, meanCorrectness: 3, p50LatencyMs: 200 });
    expect(median([5, 1, 3])).toBe(3);
  });
});
