'use client';
import {
  columnFilteringFeature,
  createColumnHelper,
  createFilteredRowModel,
  createSortedRowModel,
  filterFn_includesString,
  globalFilteringFeature,
  rowSortingFeature,
  sortFn_alphanumeric,
  tableFeatures,
  useTable,
} from '@tanstack/react-table';
import { Dialog, ToggleGroup } from 'radix-ui';
import { useMemo, useState } from 'react';
import type { CaseResult } from '@/lib/types';
import { PassBadge, pct } from './Stat';

const features = tableFeatures({
  rowSortingFeature,
  columnFilteringFeature,
  globalFilteringFeature,
  sortedRowModel: createSortedRowModel(),
  filteredRowModel: createFilteredRowModel(),
  sortFns: { alphanumeric: sortFn_alphanumeric },
  filterFns: { includesString: filterFn_includesString },
});
const helper = createColumnHelper<typeof features, CaseResult>();
const columns = helper.columns([
  helper.accessor('passed', { header: 'Result', cell: (c) => <PassBadge passed={c.getValue()} /> }),
  helper.accessor('caseId', { header: 'Case' }),
  helper.accessor('question', { header: 'Question' }),
  helper.accessor((r) => r.metrics.recallAtK, { id: 'recall', header: 'Recall', cell: (c) => pct(c.getValue()) }),
  helper.accessor((r) => r.metrics.citationPrecision, { id: 'citations', header: 'Citations', cell: (c) => pct(c.getValue()) }),
  helper.accessor((r) => r.judge.correctness, { id: 'correctness', header: 'Correct', cell: (c) => `${c.getValue()}/5` }),
  helper.accessor((r) => r.judge.faithfulness, { id: 'faithful', header: 'Faithful', cell: (c) => `${c.getValue()}/5` }),
]);

export function CaseDetail({ result }: { result: CaseResult }) {
  return (
    <div className="space-y-4 text-sm">
      <div>
        <h3 className="font-medium">Answer</h3>
        <p className="mt-1 rounded bg-panel p-3">{result.answer}</p>
        <p className="mt-1 text-muted">Cited: {result.cited.join(', ') || 'nothing'}</p>
      </div>
      <div>
        <h3 className="font-medium">Judge</h3>
        <p className="mt-1">
          <PassBadge passed={result.passed} /> correctness {result.judge.correctness}/5, faithfulness {result.judge.faithfulness}/5
        </p>
        <p className="mt-1 text-muted">{result.judge.reason}</p>
        {result.judge.missing_facts.length > 0 && <p className="mt-1 text-bad">Missing: {result.judge.missing_facts.join(', ')}</p>}
      </div>
      <div>
        <h3 className="font-medium">Retrieved</h3>
        <ol className="mt-1 space-y-2">
          {result.retrieved.map((r) => (
            <li key={r.chunkId} className="rounded border border-line p-2">
              <div className="flex justify-between text-xs text-muted">
                <span className="font-mono">{r.chunkId}</span>
                <span className="tabular-nums">{r.score.toFixed(3)}</span>
              </div>
              <p className="mt-1 whitespace-pre-wrap">{r.text}</p>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

export function CasesTable({ results }: { results: CaseResult[] }) {
  const [globalFilter, setGlobalFilter] = useState('');
  const [show, setShow] = useState<'all' | 'fail' | 'pass'>('all');
  const [open, setOpen] = useState<CaseResult | null>(null);
  const data = useMemo(() => (show === 'all' ? results : results.filter((r) => r.passed === (show === 'pass'))), [results, show]);
  const table = useTable({ features, columns, data, state: { globalFilter }, onGlobalFilterChange: setGlobalFilter, globalFilterFn: 'includesString' });

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <input value={globalFilter} onChange={(e) => setGlobalFilter(e.target.value)} placeholder="Filter cases" aria-label="Filter cases" className="rounded border border-line bg-transparent px-3 py-2 text-sm" />
        <ToggleGroup.Root type="single" value={show} onValueChange={(v) => v && setShow(v as typeof show)} aria-label="Show" className="flex rounded border border-line text-sm">
          {(['all', 'fail', 'pass'] as const).map((v) => (
            <ToggleGroup.Item key={v} value={v} className="px-3 py-1.5 capitalize data-[state=on]:bg-panel data-[state=on]:font-medium">
              {v}
            </ToggleGroup.Item>
          ))}
        </ToggleGroup.Root>
      </div>
      <div className="overflow-x-auto rounded-lg border border-line">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-line text-muted">
            <tr>
              {table.getHeaderGroups()[0]!.headers.map((h) => (
                <th key={h.id} className="px-3 py-2 font-normal">
                  <button type="button" onClick={h.column.getToggleSortingHandler()} className="hover:text-ink">
                    <table.FlexRender header={h} />
                    {{ asc: ' ↑', desc: ' ↓' }[h.column.getIsSorted() as string] ?? ''}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.getRowModel().rows.map((row) => (
              <tr key={row.id} onClick={() => setOpen(row.original)} className="cursor-pointer border-t border-line hover:bg-panel">
                {row.getAllCells().map((c) => (
                  <td key={c.id} className="px-3 py-2 tabular-nums">
                    {c.column.id === 'caseId' ? (
                      <button type="button" className="font-mono text-brand hover:underline" onClick={() => setOpen(row.original)}>
                        {row.original.caseId}
                      </button>
                    ) : (
                      <table.FlexRender cell={c} />
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Dialog.Root open={!!open} onOpenChange={(o) => !o && setOpen(null)}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 bg-black/30" />
          <Dialog.Content className="fixed top-1/2 left-1/2 max-h-[85dvh] w-[min(42rem,92vw)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-lg bg-white p-5 shadow-xl dark:bg-[oklch(0.2_0.02_260)]">
            <Dialog.Title className="font-medium">{open?.question}</Dialog.Title>
            <Dialog.Description className="font-mono text-xs text-muted">{open?.caseId}</Dialog.Description>
            <div className="mt-4">{open && <CaseDetail result={open} />}</div>
            <Dialog.Close className="mt-4 rounded border border-line px-3 py-1.5 text-sm">Close</Dialog.Close>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
