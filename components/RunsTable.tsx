'use client';
import {
  createColumnHelper,
  createSortedRowModel,
  rowSortingFeature,
  sortFn_alphanumeric,
  tableFeatures,
  useTable,
} from '@tanstack/react-table';
import type { Route } from 'next';
import Link from 'next/link';
import { useState, ViewTransition } from 'react';
import type { RunListItem } from '@/lib/repo';
import { pct } from './Stat';

const features = tableFeatures({ rowSortingFeature, sortedRowModel: createSortedRowModel(), sortFns: { alphanumeric: sortFn_alphanumeric } });
const helper = createColumnHelper<typeof features, RunListItem>();
const columns = helper.columns([
  helper.accessor((r) => r.config.label, {
    id: 'label',
    header: 'Run',
    cell: (c) => (
      <ViewTransition name={`run-title-${c.row.original.id}`}>
        <Link href={`/runs/${c.row.original.id}`} className="font-medium text-brand hover:underline">
          {c.getValue()}
        </Link>
      </ViewTransition>
    ),
  }),
  helper.accessor('createdAt', { header: 'When', cell: (c) => c.getValue().slice(0, 16).replace('T', ' ') }),
  helper.accessor((r) => `k=${r.config.k} · ${r.config.chunkSize} words`, { id: 'retrieval', header: 'Retrieval' }),
  helper.accessor((r) => r.config.generator, { id: 'generator', header: 'Generator' }),
  helper.accessor((r) => r.summary.passRate, { id: 'passRate', header: 'Pass rate', cell: (c) => `${pct(c.getValue())} (${c.row.original.summary.passed}/${c.row.original.summary.cases})` }),
  helper.accessor((r) => r.summary.meanRecall, { id: 'recall', header: 'Recall@k', cell: (c) => c.getValue().toFixed(2) }),
  helper.accessor((r) => r.summary.meanCorrectness, { id: 'correctness', header: 'Correctness', cell: (c) => c.getValue().toFixed(2) }),
]);

export function RunsTable({ runs }: { runs: RunListItem[] }) {
  const [base, setBase] = useState(runs[1]?.id ?? runs[0]?.id ?? '');
  const [head, setHead] = useState(runs[0]?.id ?? '');
  const table = useTable({ features, columns, data: runs });
  const canCompare = base && head && base !== head;
  return (
    <div>
      <div className="overflow-x-auto rounded-lg border border-line">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-line text-muted">
            <tr>
              <th className="px-3 py-2 font-normal">Base</th>
              <th className="px-3 py-2 font-normal">Head</th>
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
              <tr key={row.id} className="border-t border-line">
                <td className="px-3 py-2">
                  <input type="radio" name="base" aria-label={`Use ${row.original.config.label} as base`} checked={base === row.original.id} onChange={() => setBase(row.original.id)} />
                </td>
                <td className="px-3 py-2">
                  <input type="radio" name="head" aria-label={`Use ${row.original.config.label} as head`} checked={head === row.original.id} onChange={() => setHead(row.original.id)} />
                </td>
                {row.getAllCells().map((c) => (
                  <td key={c.id} className="px-3 py-2 tabular-nums">
                    <table.FlexRender cell={c} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-3">
        {canCompare ? (
          <Link href={`/compare/${base}/${head}` as Route} className="rounded bg-brand px-4 py-2 text-sm text-white">
            Compare base and head
          </Link>
        ) : (
          <span className="text-sm text-muted">Pick two different runs to compare.</span>
        )}
      </div>
    </div>
  );
}
