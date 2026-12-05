import type { Route } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense, ViewTransition } from 'react';
import { CasesTable } from '@/components/CasesTable';
import { Stat, pct } from '@/components/Stat';
import { getRun } from '@/lib/data.server';

async function RunView({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const run = await getRun(id);
  if (!run) notFound();
  const s = run.summary;
  return (
    <div className="space-y-6">
      <header>
        <Link href={'/' as Route} className="text-sm text-muted hover:text-ink">
          All runs
        </Link>
        <ViewTransition name={`run-title-${run.id}`}>
          <h1 className="text-2xl font-semibold">{run.config.label}</h1>
        </ViewTransition>
        <p className="text-sm text-muted">
          {run.suite} · k={run.config.k} · {run.config.chunkSize}-word chunks · {run.config.generator} · judged by {run.config.judge} · {run.createdAt.slice(0, 16).replace('T', ' ')}
        </p>
      </header>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        <Stat label="Pass rate" value={`${pct(s.passRate)} (${s.passed}/${s.cases})`} />
        <Stat label="Recall@k" value={s.meanRecall.toFixed(2)} />
        <Stat label="Citation precision" value={s.meanCitationPrecision.toFixed(2)} />
        <Stat label="Correctness" value={`${s.meanCorrectness.toFixed(2)}/5`} />
        <Stat label="Faithfulness" value={`${s.meanFaithfulness.toFixed(2)}/5`} />
      </div>
      <CasesTable results={run.results} />
    </div>
  );
}

export default function RunPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-lg bg-panel" />}>
      <RunView params={params} />
    </Suspense>
  );
}
