import { Suspense } from 'react';
import { NewRunForm } from '@/components/NewRunForm';
import { RunsTable } from '@/components/RunsTable';
import { listRuns } from '@/lib/data.server';

async function Runs() {
  const runs = await listRuns();
  return runs.length ? <RunsTable runs={runs} /> : <p className="text-muted">No runs yet. Start one below.</p>;
}

export default function Home() {
  return (
    <div className="space-y-8">
      <section>
        <h1 className="text-2xl font-semibold">Runs</h1>
        <p className="mt-1 max-w-prose text-muted">
          Each run answers the handbook suite with a RAG pipeline, scores retrieval and citations, and asks a judge to grade every answer. Pick a base and a head to see what regressed.
        </p>
        <div className="mt-4">
          <Suspense fallback={<div className="h-48 animate-pulse rounded-lg bg-panel" />}>
            <Runs />
          </Suspense>
        </div>
      </section>
      <section>
        <h2 className="mb-2 font-medium">New run</h2>
        <NewRunForm />
      </section>
    </div>
  );
}
