'use client';
import { useActionState } from 'react';
import { startRun, type RunState } from '@/app/actions';

export function NewRunForm() {
  const [state, action, pending] = useActionState<RunState, FormData>(startRun, { error: null });
  return (
    <form action={action} className="grid gap-3 rounded-lg border border-line p-4 sm:grid-cols-5 sm:items-end">
      <label className="grid gap-1 text-sm sm:col-span-2">
        <span>Label</span>
        <input name="label" required maxLength={40} defaultValue="experiment" className="rounded border border-line bg-transparent px-3 py-2" />
      </label>
      <label className="grid gap-1 text-sm">
        <span>Top k</span>
        <input name="k" type="number" min={1} max={10} defaultValue={4} className="rounded border border-line bg-transparent px-3 py-2" />
      </label>
      <label className="grid gap-1 text-sm">
        <span>Chunk size (words)</span>
        <input name="chunkSize" type="number" min={15} max={400} defaultValue={60} className="rounded border border-line bg-transparent px-3 py-2" />
      </label>
      <label className="grid gap-1 text-sm">
        <span>Generator and judge</span>
        <select name="mode" defaultValue="offline" className="rounded border border-line bg-transparent px-3 py-2">
          <option value="offline">Offline (no key)</option>
          <option value="claude">Claude</option>
        </select>
      </label>
      <div className="flex items-center gap-3 sm:col-span-5">
        <button disabled={pending} className="rounded bg-brand px-4 py-2 text-sm text-white disabled:opacity-60">
          {pending ? 'Running the suite…' : 'Run the suite'}
        </button>
        {state.error && (
          <p role="alert" className="text-sm text-bad">
            {state.error}
          </p>
        )}
      </div>
    </form>
  );
}
