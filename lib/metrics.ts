import type { CaseMetrics, CaseResult, Retrieved, RunSummary, SuiteCase } from './types';

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9$#%. ]+/g, ' ').replace(/\s+/g, ' ').trim();

const ABSTAIN = /(doesn'?t|does not) (say|cover|mention)|not (in|covered by) the handbook|no information|can'?t find|cannot find/i;

export const isAbstention = (answer: string) => ABSTAIN.test(answer);

/** Share of expected documents that appear among the retrieved chunks. */
export function recallAtK(retrieved: Retrieved[], expectedDocs: string[]): number {
  if (expectedDocs.length === 0) return 1;
  const got = new Set(retrieved.map((r) => r.docId));
  return expectedDocs.filter((d) => got.has(d)).length / expectedDocs.length;
}

/** Share of cited documents that were expected. An abstention that cites nothing on an out-of-scope case scores 1. */
export function citationPrecision(cited: string[], expectedDocs: string[]): number {
  if (cited.length === 0) return expectedDocs.length === 0 ? 1 : 0;
  const want = new Set(expectedDocs);
  return cited.filter((d) => want.has(d)).length / cited.length;
}

export function missingFacts(answer: string, facts: string[]): string[] {
  const a = norm(answer);
  return facts.filter((f) => !a.includes(norm(f)));
}

/** Share of expected facts stated in the answer. For out-of-scope cases, 1 when the answer abstains. */
export function factCoverage(answer: string, c: SuiteCase): number {
  if (c.expected_facts.length === 0) return isAbstention(answer) ? 1 : 0;
  return (c.expected_facts.length - missingFacts(answer, c.expected_facts).length) / c.expected_facts.length;
}

export function caseMetrics(c: SuiteCase, answer: string, cited: string[], retrieved: Retrieved[]): CaseMetrics {
  return { recallAtK: recallAtK(retrieved, c.expected_docs), citationPrecision: citationPrecision(cited, c.expected_docs), factCoverage: factCoverage(answer, c) };
}

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
const round = (x: number) => Math.round(x * 1000) / 1000;

export function median(xs: number[]): number {
  if (xs.length === 0) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid]! : (s[mid - 1]! + s[mid]!) / 2;
}

export function summarize(results: CaseResult[]): RunSummary {
  const passed = results.filter((r) => r.passed).length;
  return {
    cases: results.length,
    passed,
    passRate: round(results.length ? passed / results.length : 0),
    meanRecall: round(mean(results.map((r) => r.metrics.recallAtK))),
    meanCitationPrecision: round(mean(results.map((r) => r.metrics.citationPrecision))),
    meanCorrectness: round(mean(results.map((r) => r.judge.correctness))),
    meanFaithfulness: round(mean(results.map((r) => r.judge.faithfulness))),
    p50LatencyMs: Math.round(median(results.map((r) => r.latencyMs))),
  };
}
