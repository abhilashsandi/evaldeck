import type { Route } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense, ViewTransition } from 'react';
import { Stat, pct } from '@/components/Stat';
import { getDiff } from '@/lib/data.server';
import { gate, type CaseStatus } from '@/lib/diff';

const STATUS: Record<CaseStatus, { label: string; className: string }> = {
  regressed: { label: 'Regressed', className: 'bg-bad/15 text-bad' },
  fixed: { label: 'Fixed', className: 'bg-ok/15 text-ok' },
  'still-failing': { label: 'Still failing', className: 'bg-warn/20 text-warn' },
  added: { label: 'New case', className: 'bg-brand/15 text-brand' },
  removed: { label: 'Removed', className: 'bg-line text-muted' },
  'still-passing': { label: 'Still passing', className: 'bg-line text-muted' },
};

async function DiffView({ params }: { params: Promise<{ base: string; head: string }> }) {
  const { base, head } = await params;
  const diff = await getDiff(base, head);
  if (!diff) notFound();
  const verdict = gate(diff);
  const s = diff.summary;
  return (
    <div className="space-y-6">
      <header>
        <Link href={'/' as Route} className="text-sm text-muted hover:text-ink">
          All runs
        </Link>
        <h1 className="text-2xl font-semibold">
          <ViewTransition name={`run-title-${diff.base.id}`}>
            <span>{diff.base.config.label}</span>
          </ViewTransition>{' '}
          <span className="text-muted">vs</span>{' '}
          <ViewTransition name={`run-title-${diff.head.id}`}>
            <span>{diff.head.config.label}</span>
          </ViewTransition>
        </h1>
        <p className={`mt-2 rounded-lg p-3 text-sm ${verdict.ok ? 'bg-ok/10 text-ok' : 'bg-bad/10 text-bad'}`}>
          {verdict.ok ? 'No regressions. This change is safe to ship on this suite.' : verdict.reasons.join('. ') + '.'}
        </p>
      </header>

      {diff.configChanges.length > 0 && (
        <section>
          <h2 className="font-medium">What changed</h2>
          <ul className="mt-1 text-sm">
            {diff.configChanges.map((c) => (
              <li key={c.key}>
                <span className="font-mono">{c.key}</span>: {c.base} → {c.head}
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Pass rate" value={pct(s.passRate.head)} delta={s.passRate.delta} />
        <Stat label="Recall@k" value={s.meanRecall.head.toFixed(2)} delta={s.meanRecall.delta} />
        <Stat label="Correctness" value={s.meanCorrectness.head.toFixed(2)} delta={s.meanCorrectness.delta} />
        <Stat label="Faithfulness" value={s.meanFaithfulness.head.toFixed(2)} delta={s.meanFaithfulness.delta} />
      </div>

      <section>
        <h2 className="font-medium">Cases</h2>
        <ul className="mt-2 divide-y divide-line rounded-lg border border-line">
          {diff.cases.map((c) => (
            <li key={c.caseId} className="grid gap-1 p-3 text-sm md:grid-cols-[8rem_1fr_auto] md:items-start md:gap-4">
              <span className={`w-fit rounded px-2 py-0.5 text-xs font-medium ${STATUS[c.status].className}`}>{STATUS[c.status].label}</span>
              <div>
                <div>{c.question}</div>
                {(c.status === 'regressed' || c.status === 'fixed') && (
                  <dl className="mt-2 grid gap-1 text-xs md:grid-cols-2">
                    <div>
                      <dt className="text-muted">Before</dt>
                      <dd>{c.base?.answer}</dd>
                    </div>
                    <div>
                      <dt className="text-muted">After</dt>
                      <dd>{c.head?.answer}</dd>
                    </div>
                  </dl>
                )}
                {c.retrievalChanged && <p className="mt-1 text-xs text-warn">Retrieved documents changed: {c.base?.retrieved.map((r) => r.docId).join(', ')} → {c.head?.retrieved.map((r) => r.docId).join(', ')}</p>}
              </div>
              <span className="text-xs text-muted tabular-nums">
                recall {c.recallDelta > 0 ? '+' : ''}
                {c.recallDelta} · correct {c.correctnessDelta > 0 ? '+' : ''}
                {c.correctnessDelta}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

export default function ComparePage({ params }: { params: Promise<{ base: string; head: string }> }) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-lg bg-panel" />}>
      <DiffView params={params} />
    </Suspense>
  );
}
