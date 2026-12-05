import type { CaseResult, Run, RunSummary } from './types';

export type CaseStatus = 'regressed' | 'fixed' | 'still-failing' | 'still-passing' | 'added' | 'removed';

export type CaseDiff = {
  caseId: string;
  question: string;
  status: CaseStatus;
  base: CaseResult | null;
  head: CaseResult | null;
  recallDelta: number;
  correctnessDelta: number;
  /** True when the set of retrieved documents changed, a common cause of regressions. */
  retrievalChanged: boolean;
};

export type RunDiff = {
  base: Run;
  head: Run;
  summary: { [K in keyof RunSummary]: { base: number; head: number; delta: number } };
  cases: CaseDiff[];
  counts: Record<CaseStatus, number>;
  configChanges: { key: string; base: string; head: string }[];
};

const ORDER: CaseStatus[] = ['regressed', 'fixed', 'still-failing', 'added', 'removed', 'still-passing'];
const docs = (r: CaseResult | null) => [...new Set(r?.retrieved.map((x) => x.docId) ?? [])].sort().join(',');
const round = (x: number) => Math.round(x * 1000) / 1000;

export function diffRuns(base: Run, head: Run): RunDiff {
  const b = new Map(base.results.map((r) => [r.caseId, r]));
  const h = new Map(head.results.map((r) => [r.caseId, r]));
  const ids = [...new Set([...b.keys(), ...h.keys()])];
  const cases = ids.map((caseId): CaseDiff => {
    const br = b.get(caseId) ?? null;
    const hr = h.get(caseId) ?? null;
    const status: CaseStatus = !br
      ? 'added'
      : !hr
        ? 'removed'
        : br.passed && !hr.passed
          ? 'regressed'
          : !br.passed && hr.passed
            ? 'fixed'
            : hr.passed
              ? 'still-passing'
              : 'still-failing';
    return {
      caseId,
      question: (hr ?? br)!.question,
      status,
      base: br,
      head: hr,
      recallDelta: round((hr?.metrics.recallAtK ?? 0) - (br?.metrics.recallAtK ?? 0)),
      correctnessDelta: (hr?.judge.correctness ?? 0) - (br?.judge.correctness ?? 0),
      retrievalChanged: !!br && !!hr && docs(br) !== docs(hr),
    };
  });
  cases.sort((x, y) => ORDER.indexOf(x.status) - ORDER.indexOf(y.status) || x.caseId.localeCompare(y.caseId));
  const counts = Object.fromEntries(ORDER.map((s) => [s, cases.filter((c) => c.status === s).length])) as Record<CaseStatus, number>;
  const summary = Object.fromEntries(
    (Object.keys(base.summary) as (keyof RunSummary)[]).map((k) => [k, { base: base.summary[k], head: head.summary[k], delta: round(head.summary[k] - base.summary[k]) }]),
  ) as RunDiff['summary'];
  const configChanges = (Object.keys({ ...base.config, ...head.config }) as (keyof Run['config'])[])
    .filter((k) => String(base.config[k]) !== String(head.config[k]))
    .map((k) => ({ key: k, base: String(base.config[k] ?? ''), head: String(head.config[k] ?? '') }));
  return { base, head, summary, cases, counts, configChanges };
}

/** Exit-code style gate for CI: fail when any case regressed or the pass rate dropped by more than `tolerance`. */
export function gate(diff: RunDiff, tolerance = 0): { ok: boolean; reasons: string[] } {
  const reasons: string[] = [];
  if (diff.counts.regressed > 0) reasons.push(`${diff.counts.regressed} case(s) regressed: ${diff.cases.filter((c) => c.status === 'regressed').map((c) => c.caseId).join(', ')}`);
  if (diff.summary.passRate.delta < -tolerance) reasons.push(`pass rate fell from ${diff.summary.passRate.base} to ${diff.summary.passRate.head}`);
  return { ok: reasons.length === 0, reasons };
}
